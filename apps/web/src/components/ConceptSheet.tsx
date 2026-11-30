import type { ConceptId } from "@groundup/content";
import { coffeeProfile } from "../lib/business";
import type { BusinessProfile } from "../lib/business";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";

/**
 * A short plain-language explanation of a business concept, opened from an "Explain" link on a
 * driver (UX_SPEC.md §11). Beginner wording only: the manager and expert wordings need real
 * numbers and arrive with the Insights screens.
 */
export function ConceptSheet({
  concept,
  onClose,
  business = coffeeProfile,
}: {
  concept: ConceptId | null;
  onClose: () => void;
  /** Whose wording to use. Default: the coffee shop. */
  business?: BusinessProfile;
}) {
  return (
    <Sheet
      open={concept !== null}
      onClose={onClose}
      title={concept ? business.t(`concept.${concept}.title`) : ""}
      footer={<Button onClick={onClose}>Got it</Button>}
    >
      {concept ? <p>{business.t(`concept.${concept}.beginner`)}</p> : null}
    </Sheet>
  );
}
