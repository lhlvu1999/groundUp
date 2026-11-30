import { useEffect, useRef } from "react";
import { LineChart } from "../components/charts/LineChart";
import { PageHeader } from "../components/shell/AppShell";
import { Badge } from "../components/ui/Badge";
import type { BadgeVariant } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { Progress } from "../components/ui/Progress";
import { EmptyState } from "../components/ui/States";
import { track } from "../lib/analytics";
import { useRun } from "../lib/GameContext";
import { changeText, insightsFor, insightsViewedData } from "../lib/insights";
import type { FindingView } from "../lib/insights";
import { STATUS_LABEL } from "../lib/present";
import { href } from "../lib/routes";

/**
 * Insights (UX_SPEC.md §13): an overview, the trends, and what the findings rules saw. Everything is
 * computed from the weeks played so far and says how sure it is. Nothing here tells the player what
 * to decide: a finding says what it saw, the evidence, and what might be worth looking at.
 */

const PRIORITY: Record<FindingView["severity"], { variant: BadgeVariant; label: string }> = {
  high: { variant: "high-impact", label: "Priority: high" },
  medium: { variant: "warning", label: "Priority: medium" },
  low: { variant: "pending", label: "Priority: low" },
};

export function InsightsPage() {
  const { view } = useRun();
  const insights = insightsFor(view);
  const { health } = view;

  // What the player was shown, for the playtest export: which findings were on the page, so a later
  // decision can be read against what they could see. Ids and priorities only, never the wording.
  // The ref keeps it to one entry per visit when development mode runs effects twice.
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current) return;
    logged.current = true;
    track("insights_viewed", insightsViewedData(insights));
  }, []);

  return (
    <>
      <PageHeader
        title="Insights"
        description="How your business has moved, and what stands out. Everything here is worked out from the weeks you have played."
      />

      {insights.weeks === 0 ? (
        <EmptyState title="Insights start after your first week" headingLevel={2}>
          Finish a week and this page fills in with how your figures moved and what the checks saw.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="insights-overview" className="gu-stack gu-stack--tight">
            <h2 id="insights-overview" className="type-h2">
              Overview
            </h2>
            <div className="gu-grid-2">
              <Card title="Business health" headingLevel={3}>
                {health.overall.score === null ? (
                  <p className="type-small muted">Not enough weeks to score yet.</p>
                ) : (
                  <>
                    <p className="type-kpi">
                      {health.overall.score}
                      <span className="type-body muted"> / 100</span>
                    </p>
                    <Progress
                      label="Overall health"
                      value={health.overall.score}
                      valueText={health.overall.status ? STATUS_LABEL[health.overall.status] : ""}
                    />
                  </>
                )}
                <p className="type-small">
                  <a className="gu-hit" href={href.home}>
                    See the five areas and how this is worked out
                  </a>
                </p>
              </Card>

              <Card title="What changed last week" headingLevel={3}>
                {insights.changes.length === 0 ? (
                  <p className="type-small muted">
                    {insights.weeks < 2
                      ? "Needs a second week to compare with."
                      : "Nothing moved much compared with the week before."}
                  </p>
                ) : (
                  <ul className="gu-list">
                    {insights.changes.map((change) => (
                      <li key={change.id}>{changeText(change, view.profile)}</li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Biggest risks" headingLevel={3}>
                <Headlines items={insights.risks} none="Nothing is raising a flag right now." />
              </Card>

              <Card title="Biggest opportunities" headingLevel={3}>
                <Headlines items={insights.opportunities} none="Nothing stands out yet." />
              </Card>
            </div>
          </section>

          <section aria-labelledby="insights-trends" className="gu-stack gu-stack--tight">
            <h2 id="insights-trends" className="type-h2">
              Trends
            </h2>
            <div className="gu-grid-2">
              {insights.trends.map((trend) => (
                <Card key={trend.id}>
                  <LineChart
                    trend={trend}
                    onTableOpen={() => track("chart_table_opened", { chart: trend.id })}
                  />
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="insights-findings" className="gu-stack gu-stack--tight">
            <h2 id="insights-findings" className="type-h2">
              Findings
            </h2>
            {insights.risks.length + insights.opportunities.length === 0 ? (
              <EmptyState title="No finding to report" headingLevel={3}>
                {insights.clear.length === 0
                  ? "There are not yet enough weeks for any check to run."
                  : insights.clear.length === 1
                    ? `We checked ${insights.clear[0]}, and it is not raising a flag.`
                    : `We checked ${listOf(insights.clear)}, and none of them is raising a flag.`}
              </EmptyState>
            ) : (
              <div className="gu-stack">
                {[...insights.risks, ...insights.opportunities].map((finding) => (
                  <FindingCard key={finding.id} finding={finding} />
                ))}
              </div>
            )}
            {insights.waiting.length > 0 ? (
              <div className="gu-callout" role="note">
                <div>
                  <p className="type-small">
                    <strong>Checks waiting for more weeks</strong>
                  </p>
                  <ul className="gu-list type-small">
                    {insights.waiting.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </section>
        </>
      )}
    </>
  );
}

const listOf = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

function Headlines({ items, none }: { items: FindingView[]; none: string }) {
  if (items.length === 0) return <p className="type-small muted">{none}</p>;
  return (
    <ul className="gu-list">
      {items.slice(0, 3).map((item) => (
        <li key={item.id}>
          <strong>{item.title}.</strong>{" "}
          <span className="muted">{PRIORITY[item.severity].label}</span>
        </li>
      ))}
    </ul>
  );
}

function FindingCard({ finding }: { finding: FindingView }) {
  const priority = PRIORITY[finding.severity];
  return (
    <Card title={finding.title} headingLevel={3}>
      <p>
        <Badge variant={priority.variant}>{priority.label}</Badge>{" "}
        <span className="type-small muted">
          {finding.kind === "risk" ? "A risk" : "An opportunity"}
        </span>
      </p>
      <p>{finding.explanation}</p>

      <h4 className="type-small gu-finding__label">What we saw</h4>
      <ul className="gu-list type-small">
        {finding.evidence.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h4 className="type-small gu-finding__label">Likely causes</h4>
      <ul className="gu-list type-small">
        {finding.causes.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      {finding.impact ? (
        <>
          <h4 className="type-small gu-finding__label">Estimated impact</h4>
          <p className="type-small">{finding.impact} This is an estimate.</p>
        </>
      ) : null}

      <h4 className="type-small gu-finding__label">Things worth looking at</h4>
      <ul className="gu-list type-small">
        {finding.actions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h4 className="type-small gu-finding__label">How sure we are: {finding.confidence.label}</h4>
      <ul className="gu-list type-small muted">
        {finding.confidence.reasons.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Card>
  );
}
