import test from "node:test";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
for (const [module, check] of [
  ["risk-matcher-fixture-contract-check", "runContractRiskMatcherFixtureCheck"],
  ["review-model-contract-check", "runContractReviewModelChecks"],
  ["ai-safe-input-contract-check", "runContractReviewAiSafeInputChecks"],
]) {
  test(check, () => load("@/lib/contract/" + module)[check]());
}
