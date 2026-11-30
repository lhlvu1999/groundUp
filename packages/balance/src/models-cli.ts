/**
 * Keeps each released version of a business's model, so runs played on it still replay exactly
 * (ENGINE_SPEC.md §3.3).
 *
 *   pnpm models:release   adds the model now in use to the archive, if it is not there yet
 *   pnpm models:check     exits 1 if the model in use has not been released (run before deploying)
 *
 * Tuning while developing does not need a release: only a model that real players' runs were
 * started on does.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CONTENT_VERSION,
  archivedModels,
  currentFingerprint,
  currentModel,
} from "@groundup/content";
import type { BusinessType } from "@groundup/engine";

const BUSINESSES: BusinessType[] = ["coffee_shop", "online_store"];
const base = process.env.INIT_CWD ?? process.cwd();
const target = resolve(base, "packages/content/src/archive.generated.ts");

const kept = [...archivedModels()];
const missing = BUSINESSES.filter(
  (business) =>
    !kept.some((k) => k.business === business && k.hash === currentFingerprint(business)),
);

if (process.argv.includes("--check")) {
  if (missing.length > 0) {
    for (const business of missing) {
      console.error(
        `The ${business} model in use (${currentFingerprint(business)}) has not been released. Run: pnpm models:release`,
      );
    }
    process.exit(1);
  }
  console.log(`Every model in use is kept (${kept.length} in the archive).`);
} else if (missing.length === 0) {
  console.log("Nothing to release: every model in use is already kept.");
} else {
  for (const business of missing) {
    kept.push({
      business,
      hash: currentFingerprint(business),
      contentVersion: CONTENT_VERSION,
      model: currentModel(business),
    });
    console.log(
      `Kept the ${business} model ${currentFingerprint(business)} (content ${CONTENT_VERSION}).`,
    );
  }
  const text = `// Written by \`pnpm models:release\`. Do not edit by hand: a test checks each entry against its hash.
import type { BusinessType, ModelDefinition } from "@groundup/engine";

export const ARCHIVED_MODELS: readonly {
  business: BusinessType;
  hash: string;
  contentVersion: string;
  model: ModelDefinition;
}[] = ${JSON.stringify(kept, null, 2)} as unknown as readonly {
  business: BusinessType;
  hash: string;
  contentVersion: string;
  model: ModelDefinition;
}[];
`;
  writeFileSync(target, text);
  console.log(`Wrote ${target}`);
}
