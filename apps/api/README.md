# Run database and API

Stores finished runs, with their weeks, decisions and activity, so the team can study how people play. A small [Hono](https://hono.dev) service in front of Postgres.

**Anonymous by design.** There are no accounts, names, emails or typed text. A run is identified by a random id made in the player's browser. Sharing is opt-in, on the end screen, after the player has seen what is in it.

## Run it in Docker (Postgres + API)

```bash
docker compose up --build -d          # Postgres 16 and the API; migrations run on start
ADMIN_TOKEN=dev-admin-token pnpm db:smoke   # shares, repeats, forges, removes; leaves nothing behind
echo 'VITE_API_URL=http://localhost:8787' > apps/web/.env.local
pnpm dev                                    # web app on http://localhost:5173, now with "Share this run"
```
**Remove `apps/web/.env.local` before a moderated playtest** (or run `pnpm playtest:serve`, which ignores it). While it exists, `pnpm dev` offers "Share this run" to whoever is playing, and an upload goes to whatever is listening on port 8787.

| What                  | Where                                                                          |
| --------------------- | ------------------------------------------------------------------------------ |
| API                   | `http://localhost:8787` (bound to this machine only)                           |
| Postgres              | `localhost:5433`, user `groundup`, database `groundup` (5433 avoids clashing with a local Postgres) |
| Data                  | the `groundup_dbdata` Docker volume: survives `docker compose down` and restarts |

```bash
DATABASE_URL=postgres://groundup:groundup-dev@localhost:5433/groundup pnpm db:analytics
DATABASE_URL=postgres://groundup:groundup-dev@localhost:5433/groundup pnpm db:import playtest/exports
docker compose exec db psql -U groundup -d groundup        # look at the tables
docker compose logs -f api
docker compose down                   # stop, keep the data
docker compose down -v                # stop and delete the data
```

The defaults (`groundup-dev`, `dev-admin-token`) are for this machine only. Override them with `DB_PASSWORD`, `ADMIN_TOKEN` and `ALLOWED_ORIGINS` in the environment or a `.env` file next to `compose.yaml` before anyone else can reach it. If the web app is served from another address, put that address in `ALLOWED_ORIGINS`, or the browser will block the upload.

**Run the tests on real Postgres** (they use PGlite by default):

```bash
docker compose exec db psql -U groundup -d groundup -c 'CREATE DATABASE groundup_test'
TEST_DATABASE_URL=postgres://groundup:groundup-dev@localhost:5433/groundup_test pnpm --filter @groundup/api test
```

The test database is wiped before every test, so the name must end in `_test`; anything else is refused.

## Run it locally without Docker

No install beyond `pnpm install`. Without `DATABASE_URL` the service uses [PGlite](https://pglite.dev) (real Postgres, in WebAssembly) and keeps the data in `apps/api/.data/`.

```bash
pnpm api:dev                                  # API on http://localhost:8787
echo 'VITE_API_URL=http://localhost:8787' > apps/web/.env.local
pnpm dev                                      # web app on http://localhost:5173
```

Finish a run in the app: the end screen now has "Help improve the game" and a "Share this run" button. Then:

```bash
pnpm db:analytics                              # aggregates from the database
pnpm db:analytics --source player --json report.json
pnpm db:analytics --business online_store      # one business only (coffee_shop or online_store)
pnpm db:purge --days 365                       # retention: what would be removed (runs received over a year ago); add --yes to delete
pnpm db:delete --label P03                     # a participant asked for their data to be deleted: what would be removed; add --yes to delete
```

**More than one business.** Each run says which business it is (`record.initial.businessType`; a record from before there was a choice is a coffee shop). The server replays it with that business's model, files it under `business_category`, and the report shows a per-business breakdown, because a store and a café are different games: pooled bankruptcy or completion would blend them. `GET /v1/analytics?business=online_store` filters the same way (`400` for an unknown business). A new business is added in `verify.ts` and `schema.ts`; `pnpm db:smoke` checks that a deployed API knows each one.

For a real Postgres, set `DATABASE_URL` (for example `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16`, then `DATABASE_URL=postgres://postgres:pw@localhost:5432/postgres`). The service applies pending migrations on start; `pnpm db:migrate` does it on demand.

## Configuration

| Variable          | Meaning                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`    | Postgres connection string. Unset: local PGlite folder (`PGLITE_DIR` to move it).            |
| `PORT`            | Default `8787`.                                                                              |
| `ALLOWED_ORIGINS` | Comma-separated browser origins that may upload. Default `http://localhost:5173`.            |
| `ADMIN_TOKEN`     | Bearer token for `GET /v1/analytics`. Unset: that endpoint is off (404).                     |
| `VITE_API_URL`    | In the **web app's** build: the API's address. Unset: "Share this run" is hidden.             |

## API

| Method and path       | Who         | What                                                                                                                                                  |
| --------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/runs`       | Players     | Share a finished run. `201 {id, deleteToken}` the first time, `200 {id, alreadyShared}` if the same `clientRunId` was sent before. `400` bad shape, `413` too big, `422` the replay did not match, `429` too many. |
| `DELETE /v1/runs/:id` | Players     | `Authorization: Bearer <deleteToken>`. `204`, or `404` for a wrong token and an unknown run alike.                                                      |
| `GET /v1/analytics`   | Team        | `Authorization: Bearer <ADMIN_TOKEN>`. Aggregates only, never rows. Optional `?source=player` or `playtest`.                                           |
| `GET /health`         | Anyone      | `{ok: true}`                                                                                                                                          |

## Tables (`migrations/001_init.sql`)

- `runs`: one row per run. Mode (`simulation` or `live`), source (`player` or `playtest`), versions, starting conditions, outcome, final cash and health, sessions and active minutes, the replayable `record` (business name removed), and the hash of the delete token.
- `run_weeks`: cash, customers, revenue, profit and health per week.
- `run_decisions`: event, option, whether it applied by default, what was predicted and what happened, the verdict, the reflection.
- `run_events`: the activity log (what was opened and when).

Money is in cents. Children are removed with their run (`ON DELETE CASCADE`).

Add a migration as a new numbered file (`002_...sql`); never edit one that has been applied.

## What it protects against

- **Forged or damaged runs.** For a simulation run the server replays the engine record and compares every week with what was sent. A mismatch is rejected (`422`) and nothing is stored. A run recorded by a different engine version cannot be replayed here, so it is accepted and marked `verified = false`. Filter on `verified` for analysis that must be trustworthy.
- **Identifying data.** The business name is removed before sending and again by the importer; labels are only kept for facilitator imports; every string is length-limited and fields are enums or numbers.
- **Abuse of a public endpoint.** Body size cap (1 MB), list caps, per-address rate limit (20 uploads per hour), CORS only for listed origins.
- **Keeping data the player wants gone.** `DELETE` with the token the player was given once. Only a hash of it is stored.

## Playtest files

```bash
pnpm db:import playtest/exports
```

Loads a facilitator's exported `.json` files as `source = playtest`, with their `P03`-style label. Repeating it skips files already loaded. Add `--source synthetic` for runs made by the synthetic testers (`playtest/SYNTHETIC_TESTERS.md`). Reports and `GET /v1/analytics` leave synthetic runs out unless you ask for `?source=synthetic` or `all`.

## Known limits

- **Live-business support is provisional.** `mode = live` accepts weekly figures and decisions as ids and numbers, and the tables are shared, but there is no live model, no client sending it, and the analytics report covers simulation runs only.
- The rate limiter is in memory, per process. Behind several instances or a proxy it needs a shared store, and `x-forwarded-for` must be set by a proxy you trust.
- First write wins: a run is stored as sent. There is no update endpoint.
- Rows have no retention limit yet. Decide one (and write it in the consent text) before collecting from the public.
- Predictions, verdicts and the activity log come from the player's browser and are not checked; only the weeks and outcome are replayed.
- No hosting is set up. Any Postgres works; the service is a plain Node process.
