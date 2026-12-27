import "dotenv/config";
import {
  AI_FEATURES,
  getAiFeatureStatus,
} from "../server/_core/ai/features";
import { isAiEnabled } from "../server/_core/aiFeatures";
import { getMonthlyUsage } from "../server/_core/ai/limits";

/**
 * Prints each AI feature's provider, model, whether its API key is present
 * (never the key itself), rate limit and monthly cap usage.
 */
function main() {
  const master = isAiEnabled();
  const rows = AI_FEATURES.map(def => {
    const status = getAiFeatureStatus(def.key);
    return {
      feature: def.key,
      envPrefix: status.envPrefix,
      label: status.labelAr,
      ready: master && status.enabled && status.hasApiKey && status.providerValid,
      masterEnabled: master,
      featureEnabled: status.enabled,
      provider: status.provider,
      model: status.model,
      apiKey: status.hasApiKey,
      apiKeySource: status.apiKeySource,
      apiKeyEnv: status.hasApiKey ? status.apiKeyEnvHint : "-",
      usedThisMonth: getMonthlyUsage(def.key),
      monthlyCap: status.monthlyCap,
      rateLimit15m: status.rateLimit15m,
      prompts: status.prompts.join(",") || "-",
    };
  });

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ masterEnabled: master, features: rows }, null, 2));
    return;
  }

  console.log(`AI_FEATURES_ENABLED (master): ${master ? "true" : "false"}`);
  console.log("");
  for (const row of rows) {
    console.log(
      `${row.feature} [${row.envPrefix}] — ${row.label}\n` +
        `  ready=${row.ready ? "yes" : "no"} · enabled=${row.featureEnabled ? "true" : "false"} · provider=${row.provider} · model=${row.model}\n` +
        `  key=${row.apiKey ? "present" : "missing"} (${row.apiKeySource}${row.apiKey ? ` · fallback env ${row.apiKeyEnv}` : ""}) · rate=${row.rateLimit15m}/15m · monthly=${row.usedThisMonth}/${row.monthlyCap}\n` +
        `  prompts=${row.prompts}`
    );
  }
}

main();
