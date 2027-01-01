import "dotenv/config";
import { createConnection } from "mysql2/promise";
import {
  ADDON_SEEDS,
  GOLD_BOX_SEEDS,
  PLAN_SEEDS,
  seedPlanCatalog,
  type SeedExecutor,
} from "../server/planCatalogSeed";

const apply = process.argv.includes("--apply");

async function main() {
  console.log(apply ? "MODE: APPLY" : "MODE: DRY RUN (no writes)");
  console.log(`plans: ${PLAN_SEEDS.length}`);
  for (const plan of PLAN_SEEDS) {
    console.log(
      `- ${plan.code} | ${plan.nameAr} | status=${plan.status} | price=null`
    );
  }
  console.log(`addons: ${ADDON_SEEDS.length}`);
  for (const addon of ADDON_SEEDS) {
    console.log(
      `- ${addon.code} | ${addon.nameAr} | monthly=${addon.priceMonthly}`
    );
  }
  console.log(`gold_boxes: ${GOLD_BOX_SEEDS.length}`);

  if (!apply) return;

  const databaseUrl = (process.env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required with --apply");
  }

  const connection = await createConnection(databaseUrl);
  try {
    const result = await seedPlanCatalog(connection as unknown as SeedExecutor);
    console.log(
      `inserted: plans=${result.plansInserted}, addons=${result.addonsInserted}`
    );
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
