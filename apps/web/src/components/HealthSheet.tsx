import {
  CASH_CAP,
  DIMENSION_CAP,
  HEALTH_DIMENSIONS,
  HEALTH_WEIGHTS,
  SETTLED_AFTER_PERIODS,
  TREND_THRESHOLD,
  statusForScore,
} from "@groundup/metrics";
import type { HealthStatus } from "@groundup/metrics";
import type { BusinessProfile } from "../lib/business";
import { dimensionName, STATUS_LABEL } from "../lib/present";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";

/**
 * "How is this calculated?" for Business Health. The numbers on it (the weights, the two caps,
 * where each word starts, how big a change must be to show an arrow) are read from the scoring
 * code itself, so this page cannot say something the score does not do. The sentence for each area
 * is the business's own wording.
 */

/** The lowest score that earns each word, found by asking the scoring code. */
export function statusBands(): { status: HealthStatus; from: number }[] {
  const bands: { status: HealthStatus; from: number }[] = [];
  for (let score = 100; score >= 0; score--) {
    const status = statusForScore(score);
    const last = bands[bands.length - 1];
    if (last && last.status === status) last.from = score;
    else bands.push({ status, from: score });
  }
  return bands;
}

const WORDS_OF = (business: BusinessProfile) => ({ customers: business.words.customersLower });

export function HealthSheet({
  open,
  onClose,
  business,
}: {
  open: boolean;
  onClose: () => void;
  business: BusinessProfile;
}) {
  const { t } = business;
  const byWeight = [...HEALTH_DIMENSIONS].sort(
    (a, b) =>
      HEALTH_WEIGHTS[b] - HEALTH_WEIGHTS[a] ||
      HEALTH_DIMENSIONS.indexOf(a) - HEALTH_DIMENSIONS.indexOf(b),
  );
  const bands = statusBands();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("health.how.title")}
      footer={<Button onClick={onClose}>Got it</Button>}
    >
      <div className="gu-stack gu-stack--tight">
        <p>{t("health.how.intro")}</p>

        <h3 className="type-h3">The five areas</h3>
        <dl className="gu-how">
          {byWeight.map((id) => (
            <div key={id} className="gu-how__row">
              <dt>
                {dimensionName(id, business)}{" "}
                <span className="muted">(counts for {Math.round(HEALTH_WEIGHTS[id] * 100)}%)</span>
              </dt>
              <dd>
                {t(`health.how.${id}`, { ...WORDS_OF(business), weeks: SETTLED_AFTER_PERIODS })}
              </dd>
            </div>
          ))}
        </dl>
        <p className="type-small">{t("health.how.weights")}</p>

        <h3 className="type-h3">{t("health.how.caps.title")}</h3>
        <ul>
          <li>{t("health.how.caps.cash", { ...CASH_CAP })}</li>
          <li>{t("health.how.caps.dimension", { ...DIMENSION_CAP })}</li>
        </ul>

        <h3 className="type-h3">{t("health.how.bands")}</h3>
        <ul>
          {bands.map(({ status, from }, i) => {
            const above = bands[i - 1];
            const range = above ? `${from} to ${above.from - 1}` : `${from} to 100`;
            return (
              <li key={status}>
                <strong>{STATUS_LABEL[status]}</strong>:{" "}
                {from === 0 ? `below ${bands[i - 1]!.from}` : range}
              </li>
            );
          })}
        </ul>
        <p className="type-small">{t("health.how.trend", { points: TREND_THRESHOLD })}</p>
        <p className="type-small muted">{t("health.how.honest")}</p>
      </div>
    </Sheet>
  );
}
