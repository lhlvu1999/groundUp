# Hosting the App and the Run Database

Why this exists: today the app and the run database run only on a developer's machine. That is enough for in-person playtests, but **remote playtests and public sharing need both hosted**. This note compares the main options for a pilot and says what to do before turning it on.

**Read this first:** the prices and limits come from web search summaries of each vendor's own pages and some third-party articles, not from reading the pages in full. Plans and prices change, and some sources disagreed. Confirm every number on the vendor's pricing page on the day you decide. Nothing has been created or paid for: that needs your accounts.

## What has to be hosted

| Piece        | What it is                                                                | What it needs                                                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Web app**  | A static build (`pnpm --filter @groundup/web build`, hash routes)         | Any static host with HTTPS. Its `VITE_API_URL` is fixed at **build time**, so the API must exist first                                                                                                            |
| **API**      | A Node server (`apps/api/Dockerfile`, port 8787)                          | An always-on container (a sleeping server makes "Share this run" fail on first tap), **one instance** (the rate limiter is in memory), HTTPS, and the settings below                                              |
| **Database** | Postgres 13 or newer (uses `gen_random_uuid`, `jsonb`, `percentile_cont`) | **Backups**, a persistent disk, a connection string. A run is small: the 330 synthetic runs averaged 11 KB as export files (largest 25 KB). Even at five times that in the database, 1 GB holds about 18,000 runs |

API settings: `DATABASE_URL` (required in production: the API now **refuses to start** without it, so it cannot quietly keep data on a disk that is lost at the next deploy), `ALLOWED_ORIGINS` (the web app's address, or browsers block uploads), `ADMIN_TOKEN` (a long random secret; without it the analytics endpoint is off), `PORT` if the host assigns one.

## The options

Monthly cost for **one web app, one small always-on API, and a database with backups**, as listed in the sources. Verify before relying on them.

| Option                                                                                       | About a month                               | Good                                                                                     | Watch out for                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Render, paid**: static web (listed as free; confirm), API container ($7), Postgres ($6) | about $13                                   | One dashboard for all three; runs our Dockerfile; no sleeping on a paid instance         | Check that the $6 database includes **backups** (the free one does not). Free database expires after 30 days; free web service sleeps after 15 minutes                             |
| **B. Railway**: web, API and Postgres in one project                                         | about $10 to $20 (from $5 plan, plus usage) | Simple, billed by the second, runs Dockerfiles                                           | Usage-based so the bill varies; Postgres is a service you size yourself; check what backups it gives                                                                               |
| **C. Neon (database) + Fly.io (API) + any static host**                                      | about $3 to $5                              | Cheapest; Neon's free plan gives 1 GB, no overage bills; a small Fly machine is about $2 | Neon's free compute suspends after 5 minutes idle, so the first request after a quiet spell is slower; confirm Neon's backup and history terms for the free plan; three dashboards |
| **D. Fly.io all in one**                                                                     | about $40                                   | Managed Postgres includes high availability, backups and pooling                         | The most expensive here: managed Postgres alone starts around $38                                                                                                                  |
| **E. Vercel (web) + serverless API**                                                         | $0 to $20+                                  | Easiest for the static app                                                               | Hobby is **non-commercial only**; our API is built for a long-running server (in-memory limiter, connection pool), so serverless means rework. Fine for the web app alone          |
| **F. Supabase free (database only)**                                                         | $0                                          | 500 MB, easy to set up                                                                   | Free projects **pause after a week of inactivity** and have no automatic backups: fine for a throwaway test, not for playtest data                                                 |

## Recommendation

**For the pilot, option A (Render, paid tiers)**: about $13 a month for a setup with nothing sleeping and one place to look. It runs `apps/api/Dockerfile` unchanged, the web app is a free static site, and the paid database is the cheapest of the managed options that is meant to be kept. Render's docs say the paid $6 database includes point-in-time recovery (see "First deploy" below; confirm it on the pricing page). If it turns out **not** to, use B or C instead: **do not run playtest data on a database with no backups.**

If cost matters more than convenience, **option C** works and costs about a quarter as much, at the price of three dashboards and a slow first request.

Do not use free tiers that sleep, expire or pause (Render free, Supabase free) for anything that holds participants' data.

## Before turning it on

Decide or do, in this order:

- [ ] **How long data is kept**, and write it in the consent note and in the share text (`SHARE_CONSENT_VERSION` in `@groundup/metrics`, then the card in `apps/web/src/components/ShareCard.tsx`). The server never deletes anything by itself. The command that enforces a limit exists and is tested: `pnpm db:purge --days 365` says what it would remove (runs received more than that many days ago, real people only by default), and `--yes` deletes. Decide the number, then schedule it (a Render cron job, or run it by hand each month); nothing runs it today.
- [ ] **A privacy review of the consent wording** by whoever your organisation uses for that, before any public player can share. In-person playtests are covered by `playtest/CONSENT.md`. Give your reviewer `PRIVACY_REVIEW.md`: it says what is collected, where it goes, and where the wording and the code disagree (eight places; four are already fixed, four are for the reviewer to weigh). Also: nothing deletes data on a schedule, so decide the number and then schedule `pnpm db:purge`. `pnpm db:delete --label P03` removes one participant's runs on request.
- [ ] **Where the data lives** (the region), and that it matches what the consent says.
- [ ] **Backups are on** and you have tried a restore at least once.
- [ ] **Secrets:** a long random `ADMIN_TOKEN` and database password, held only in the host's secret settings; not the development defaults (`dev-admin-token`, `groundup-dev`).
- [ ] **Order:** deploy the database, then the API, then build the web app with `VITE_API_URL` set to the API's address, then set `ALLOWED_ORIGINS` on the API to the web app's address.
- [ ] **Prove it:** `ADMIN_TOKEN=<your token> pnpm db:smoke https://<your-api>` passes every check (twelve, including an online-store run), then play one run in a browser on the live address and share it.
- [ ] **One API instance only** (the rate limiter is per process).
- [ ] **A cost alert** on the account, and someone who gets the host's emails.
- [ ] **Delete the test run** your smoke test and rehearsal made, or label it, so it does not count as a player.

## What is ready without any account

- **`render.yaml`** describes all three pieces and passes Render's published schema. The static site also sends safe headers: no file-type guessing, no framing, no referrer, no camera or microphone, hashed assets cached for a year and the page itself never cached, so a new deploy shows at once. It has **no Content-Security-Policy** on purpose: that needs the API's real address, which is known only after the first deploy; add one then.
- **Retention command** (above), with tests on PGlite and real Postgres, and safe by default: it reports unless given `--yes`, refuses a nonsense number of days, and leaves synthetic testers alone unless asked.
- **A smoke test** that checks a deployed API knows both businesses, a forged run is rejected, deletion works and analytics need the token.
- **The API refuses to start in production without a database**, so a misconfigured deploy fails at once.

What cannot be done without you: the repository on GitHub or GitLab, the account and payment, the region, the retention number, and the privacy review of the consent wording.

## What changed in the code

The API now refuses to start in production without `DATABASE_URL`, so a misconfigured deploy fails loudly on the first start instead of losing runs on the next. It is tested, mutation-checked, and shown in the Docker image: a container started with no database stops with a clear message. Set `PGLITE_DIR` on purpose if you ever really want a local file in production, and put it on a persistent volume.

## First deploy on Render (the choice made)

`render.yaml` at the repository root describes all three pieces: a private Postgres (`basic-256mb`, no access from the internet), the API (`starter`, one instance, health check on `/health`, built from `apps/api/Dockerfile`) and the web app (a static site that builds with `pnpm --filter @groundup/web build`). It passes Render's published schema, and the web build command was run here with a test `VITE_API_URL` and the address ended up in the bundle. **It has not been run on a Render account**, so the steps below include what to confirm.

**Backups, checked:** Render says every paid Postgres gets point-in-time recovery (3 days on a Hobby workspace, 7 on a Pro one); the free one gets none. That settles the open question in the recommendation, from Render's own docs via search. Confirm it on the pricing page, and still try one restore.

1. **Put the code on GitHub or GitLab.** This folder is not a git repository yet, and a Blueprint is read from one. Use a private repository: it holds participant-facing wording and the balance notes. Check that `.env*` files stay out (the `.gitignore` already excludes them).
   - **What the first commit would hold, checked 2026-11-30** on a copy made with `git init` and `git add -A`: 290 files, about 2 MB, no binaries, the largest file is the lockfile at about 100 KB, then a generated content file and the Stage 0 plan, each under 93 KB. `gitleaks` (8.30.1) found no leaks in them, and a search found no personal paths, names or email addresses (the only address is the `you@example.com` test fixture). The only ignored file present was `apps/web/.env.local`, as intended. `playtest/exports/` held only `.gitkeep`.
   - **Do this yourself, in this folder:** `git init -b main`, `git add -A`, then check `git ls-files | wc -l` is about 290 and `git status --ignored --short` lists `apps/web/.env.local` as ignored (`!!`). If you have participant exports by then, confirm none of them is listed. Commit, add the private remote, and push.
   - **Things that will be in the repository that you may not expect:** `.claude/launch.json` (how the app's dev servers start; harmless), and `spec-v1/`, the original specification pack (its README calls it the initial specification; the root `PRODUCT_SPEC.md` has since grown from 902 to 1173 lines). Keep it as history, or delete it if it is not wanted.
   - **The CI workflow, run locally, 2026-11-30:** from a clean export of exactly the staged files (`git checkout-index`), on Node 22.16 and pnpm 8.15.4, every step of `.github/workflows/ci.yml` passed in order: install with a frozen lockfile, lint, typecheck, test (engine 92, metrics 105, content 51, balance 145, web 471 with 1 skipped, api 63), balance bands, format check and build. So no file the build needs is being left out by `.gitignore`. GitHub's own runner (Ubuntu, Node 22.23.5, x64) then **failed the first push at one test**, the frozen-hash test, because `Math.log` differs in its last digit between macOS and Linux; it only touches the causal trace, and the test now rounds fractions before hashing (see `ENGINE_SPEC.md`, "Cross-engine floating point"). With that fix every CI step passes on a Mac and on Linux in Docker (arm64 natively, x64 emulated for the one test). The tests that need a real Postgres are skipped on both, unless `TEST_DATABASE_URL` is set.
   - **Dependency audit (`pnpm audit`), 2026-11-30:** the first run found 17 known vulnerabilities (3 critical, 2 high, 11 moderate, 1 low). Fifteen were in test and build tooling and went away with vitest 2.1.9 to 4.1.12 and vite 5.4.21 to 6.4.6; all the CI steps and `pnpm playtest:serve` were run again afterwards and passed. **The last two, both in the API, were cleared the same day** by upgrading `zod` 3.25.76 to 4.6.7 (high) and `@hono/node-server` 1.19.19 to 2.1.11 (moderate); `pnpm audit` now reports no known vulnerabilities. The only code change was that `z.record` takes a key type as well as a value type. It was checked three ways beyond the 63 API tests: the upload schema gave the same accept or reject answer under zod 3 and zod 4 on 11,928 valid and altered uploads (every field deleted, nulled, retyped, oversized, over a limit, or given an extra key, for both businesses); the project's smoke test passed (all 12 checks) against the real server and against the built production image, which also showed CORS refusing a stranger's origin and the 1 MB limit and bad-JSON replies unchanged. Run `pnpm audit` again before the first deploy, since new advisories appear over time. It also found that `pnpm api:dev` failed on a fresh clone (the local database folder `apps/api/.data` is git-ignored and PGlite creates only the last folder); that is fixed and tested.
   - **Not done, and fine for a private repository:** there is no `LICENSE` (every package is `private`), and the CI workflow pins its actions to major versions (`@v4`), not to commit hashes.
2. **Region:** the file says `oregon` in two places, the database and the API (the static site has no region). Change both together if the data should live elsewhere (the choices are oregon, ohio, virginia, frankfurt, singapore); they must match so the API reaches the database over the private network.
3. **In Render:** New, then Blueprint, pick the repository. Render shows the three resources and the monthly total; check it says about $13 before approving.
4. **Look at what it created.** The two cross-references are the part I could not test, and each would fail quietly:
   - On `groundup-api`, **Environment**: `ALLOWED_ORIGINS` should be the web app's `https://….onrender.com` address and `ADMIN_TOKEN` a generated value (copy it into your password manager).
   - On `groundup-web`, **Environment**: `VITE_API_URL` should be the API's `https://….onrender.com` address.
   - If either is empty or wrong, set it by hand. `VITE_API_URL` is fixed into the build, so after changing it use **Manual Deploy** on the web app.
5. **Prove it** (the API's address is on its page): `ADMIN_TOKEN=<token> pnpm db:smoke https://<api>.onrender.com`, then play one run on the live web address and share it. Delete both test runs afterwards.
6. **Alerts:** set a spend notification and make sure someone reads the account's emails.

**Before every deploy after the first, once real players exist:** run `pnpm models:check`. It fails if the rules in use (the model of either business) were changed since the last release. If it fails, run `pnpm models:release` and commit the result. That keeps the version players' runs were started on replayable, so a saved run, a shared run and the server's replay check all still mean what they did. Skipping it means runs started on the unreleased version cannot be opened or verified (the app says so rather than showing wrong numbers). It is deliberately not part of `pnpm check`: tuning while developing should not add a copy of the rules each time.

Automatic deploys are off in the file on purpose: while the pilot holds real people's data, a push should not change the live system until someone chooses to deploy.

## What I cannot do

Create the accounts, enter payment details, push the repository, or choose the region: those are yours. I can run the smoke test once you give me the live address and token. I will not need the token pasted into this chat if you run the command yourself.

## Sources

Figures are from search summaries; open these before deciding.

- Render: [Deploy for free (limits, sleep, expiry)](https://render.com/docs/free), [pricing explained (third party)](https://livemy.app/blog/render-pricing), [Postgres recovery and backups](https://render.com/docs/postgresql-backups), [Blueprint reference](https://render.com/docs/blueprint-spec), [Blueprint JSON schema](https://render.com/schema/render.yaml.json), [environment variables (`RENDER_EXTERNAL_URL`)](https://render.com/docs/environment-variables)
- Fly.io: [pricing](https://fly.io/pricing), [managed Postgres](https://fly.io/docs/mpg)
- Railway: [pricing plans](https://docs.railway.com/pricing/plans)
- Neon: [pricing](https://neon.com/pricing), [plan limits](https://neon.com/docs/introduction/limits)
- Vercel: [Hobby plan (non-commercial)](https://vercel.com/docs/plans/hobby-plan), [pricing](https://vercel.com/pricing)
- Supabase: [pricing](https://supabase.com/pricing), [project pausing](https://supabase.com/docs/guides/platform/pausing)
