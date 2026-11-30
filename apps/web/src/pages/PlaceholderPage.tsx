import { PageHeader } from "../components/shell/AppShell";
import { Card } from "../components/ui/Card";
import { ButtonLink } from "../components/ui/ButtonLink";

/**
 * Honest placeholder for screens that arrive in M5. It says what it is, and shows the next
 * useful thing, rather than faking content with invented numbers.
 */
export function PlaceholderPage({
  title,
  description,
  milestone = "M5",
}: {
  title: string;
  description: string;
  milestone?: string;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card title={`Coming in ${milestone}`} headingLevel={2} icon="info">
        <p className="type-body">
          The app shell, design primitives and learning components are ready. This screen is built
          next, on the real simulation engine.
        </p>
        <p>
          <ButtonLink href="#/kit" variant="secondary">
            Open the design kit
          </ButtonLink>
        </p>
      </Card>
    </>
  );
}
