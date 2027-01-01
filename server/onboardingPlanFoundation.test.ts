import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getTableConfig } from "drizzle-orm/mysql-core";
import { describe, expect, it } from "vitest";
import {
  addons,
  auditLogs,
  goldBoxes,
  goldLedger,
  paymentReceipts,
  paymentRequestItems,
  paymentRequests,
  plans,
  stores,
  subscriptionAddons,
  subscriptions,
  users,
} from "../drizzle/schema";
import {
  ADDON_SEEDS,
  GOLD_BOX_SEEDS,
  PLAN_SEEDS,
  seedPlanCatalog,
  type SeedExecutor,
} from "./planCatalogSeed";

function tableConfig(table: any) {
  const config = getTableConfig(table);
  const columns = new Map<string, any>(
    config.columns.map((column: any) => [column.name, column])
  );
  const indexes = new Map<string, any>(
    config.indexes.map((index: any) => [index.config.name, index.config])
  );
  return { config, columns, indexes };
}

function enumValues(column: any): string[] {
  return Array.from(column.enumValues ?? []) as string[];
}

describe("phase 1A data model", () => {
  it("expands user roles with legacy compatibility and stores onboarding/locale fields", () => {
    const { columns } = tableConfig(users);
    const role = columns.get("role");
    expect(enumValues(role)).toEqual([
      "merchant",
      "super_admin",
      "user",
      "admin",
    ]);
    expect(role.default).toBe("merchant");
    expect(role.notNull).toBe(true);

    const preferredLocale = columns.get("preferred_locale");
    expect(enumValues(preferredLocale)).toEqual(["ar", "en", "fr"]);
    expect(preferredLocale.default).toBe("ar");
    expect(preferredLocale.notNull).toBe(true);

    const onboardingStatus = columns.get("onboarding_status");
    expect(enumValues(onboardingStatus)).toEqual([
      "not_started",
      "in_progress",
      "completed",
    ]);
    expect(onboardingStatus.default).toBe("not_started");

    expect(columns.get("current_step").default).toBe(1);
    expect(columns.get("current_step").notNull).toBe(true);
    expect(columns.get("phone").notNull).toBe(false);
    expect(columns.get("activity_code").notNull).toBe(false);
    expect(columns.get("selected_plan_code").notNull).toBe(false);
    expect(columns.get("trial_used").default).toBe(false);
    expect(columns.get("trial_used_at").notNull).toBe(false);
  });

  it("adds store status/locale while keeping isActive", () => {
    const { columns } = tableConfig(stores);
    expect(enumValues(columns.get("store_status"))).toEqual([
      "draft",
      "active",
      "suspended",
      "archived",
    ]);
    expect(columns.get("store_status").default).toBe("draft");
    expect(enumValues(columns.get("store_locale"))).toEqual([
      "ar",
      "en",
      "fr",
    ]);
    expect(columns.get("store_locale").default).toBe("ar");
    expect(columns.get("isActive")).toBeDefined();
    expect(columns.get("language")).toBeDefined();
  });

  it("defines plan catalog columns, draft default and unique code", () => {
    const { columns, indexes } = tableConfig(plans);
    expect(indexes.get("plans_code_unique")?.unique).toBe(true);
    expect(indexes.get("plans_code_unique")?.columns.map((c: any) => c.name)).toEqual([
      "code",
    ]);
    expect(columns.get("status").default).toBe("draft");
    expect(enumValues(columns.get("status"))).toEqual([
      "draft",
      "published",
      "archived",
    ]);
    for (const name of [
      "code",
      "name_ar",
      "name_en",
      "name_fr",
      "description_ar",
      "description_en",
      "description_fr",
      "price_monthly",
      "price_yearly",
      "duration_days",
      "max_stores",
      "max_visible_products",
      "max_visible_orders_per_month",
      "max_landing_pages",
      "plan_gold",
      "max_templates",
      "max_delivery_accounts",
      "max_pixels",
      "max_confirmation_accounts",
      "max_custom_domains",
      "features",
    ]) {
      expect(columns.has(name), `plans.${name}`).toBe(true);
    }
    for (const nullable of [
      "price_monthly",
      "price_yearly",
      "duration_days",
      "max_stores",
      "max_visible_products",
      "max_visible_orders_per_month",
      "max_landing_pages",
      "plan_gold",
      "max_templates",
      "max_delivery_accounts",
      "max_pixels",
      "max_confirmation_accounts",
      "max_custom_domains",
      "features",
    ]) {
      expect(columns.get(nullable).notNull, `${nullable} nullable`).toBe(false);
    }
  });

  it("indexes lookups on owner, status, type, expiry, actor and target", () => {
    const subs = tableConfig(subscriptions);
    expect(
      subs.indexes.get("subscriptions_owner_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["owner_id"]);
    const requests = tableConfig(paymentRequests);
    expect(
      requests.indexes.get("payment_requests_owner_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["owner_id"]);
    expect(
      requests.indexes.get("payment_requests_status_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["status"]);
    const ledger = tableConfig(goldLedger);
    expect(
      ledger.indexes.get("gold_ledger_owner_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["owner_id"]);
    expect(
      ledger.indexes.get("gold_ledger_type_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["type"]);
    expect(
      ledger.indexes.get("gold_ledger_expires_at_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["expires_at"]);
    const audit = tableConfig(auditLogs);
    expect(
      audit.indexes.get("audit_logs_target_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["target_type", "target_id"]);
    expect(
      audit.indexes.get("audit_logs_actor_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["actor_id"]);
    expect(
      audit.indexes.get("audit_logs_created_at_idx")?.columns.map((c: any) => c.name)
    ).toEqual(["created_at"]);
  });

  it("defines addons, gold boxes, subscriptions, payments, ledger and audit logs", () => {
    const addonsTable = tableConfig(addons);
    expect(addonsTable.indexes.get("addons_code_unique")?.unique).toBe(true);
    expect(addonsTable.columns.get("price_monthly").notNull).toBe(true);
    expect(addonsTable.columns.get("status").default).toBe("draft");

    const boxes = tableConfig(goldBoxes);
    expect(boxes.indexes.get("gold_boxes_code_unique")?.unique).toBe(true);
    expect(boxes.columns.get("gold_count").notNull).toBe(true);
    expect(boxes.columns.get("price").notNull).toBe(true);
    expect(boxes.columns.get("name_ar").notNull).toBe(true);
    expect(boxes.columns.get("name_en").notNull).toBe(false);
    expect(boxes.columns.get("name_fr").notNull).toBe(false);

    const subs = tableConfig(subscriptions);
    expect(enumValues(subs.columns.get("status"))).toEqual([
      "draft",
      "trialing",
      "active",
      "grace",
      "expired",
      "cancelled",
      "suspended",
    ]);
    expect(subs.columns.get("status").default).toBe("draft");
    for (const name of [
      "owner_id",
      "plan_id",
      "current_period_start",
      "current_period_end",
      "trial_start_at",
      "trial_end_at",
      "grace_end_at",
      "scheduled_plan_id",
    ]) {
      expect(subs.columns.has(name), `subscriptions.${name}`).toBe(true);
    }

    const subAddons = tableConfig(subscriptionAddons);
    expect(enumValues(subAddons.columns.get("status"))).toEqual([
      "active",
      "frozen",
      "expired",
    ]);
    expect(subAddons.columns.get("quantity").default).toBe(1);
    expect(subAddons.columns.get("starts_at").notNull).toBe(true);
    expect(subAddons.columns.get("ends_at").notNull).toBe(false);
    expect(subAddons.columns.get("payment_request_id").notNull).toBe(false);

    const requests = tableConfig(paymentRequests);
    expect(requests.indexes.get("payment_requests_reference_unique")?.unique).toBe(
      true
    );
    expect(enumValues(requests.columns.get("type"))).toEqual([
      "subscription",
      "renewal",
      "upgrade",
      "addon",
      "gold",
      "combined",
    ]);
    expect(enumValues(requests.columns.get("status"))).toEqual([
      "pending_payment",
      "awaiting_review",
      "approved",
      "rejected",
      "expired",
      "cancelled",
    ]);
    expect(requests.columns.get("status").default).toBe("pending_payment");
    for (const name of [
      "reference",
      "owner_id",
      "amount_dzd",
      "expires_at",
      "rejection_reason_code",
      "rejection_note",
      "created_at",
      "approved_at",
      "rejected_at",
      "reviewed_by",
      "updated_at",
    ]) {
      expect(requests.columns.has(name), `payment_requests.${name}`).toBe(true);
    }
    expect(requests.columns.get("reviewed_by").notNull).toBe(false);
    expect(requests.columns.get("updated_at").notNull).toBe(true);

    const items = tableConfig(paymentRequestItems);
    expect(enumValues(items.columns.get("item_type"))).toEqual([
      "subscription",
      "renewal",
      "upgrade",
      "addon",
      "gold",
    ]);
    for (const name of [
      "payment_request_id",
      "item_type",
      "reference",
      "description_ar",
      "description_en",
      "description_fr",
      "quantity",
      "amount_dzd",
    ]) {
      expect(items.columns.has(name), `payment_request_items.${name}`).toBe(true);
    }
    expect(items.columns.has("description")).toBe(false);
    expect(items.columns.get("description_en").notNull).toBe(false);
    expect(items.columns.get("description_fr").notNull).toBe(false);

    const receipts = tableConfig(paymentReceipts);
    expect(enumValues(receipts.columns.get("review_status"))).toEqual([
      "pending",
      "approved",
      "rejected",
    ]);
    expect(receipts.columns.get("review_status").default).toBe("pending");
    expect(receipts.columns.has("file_url")).toBe(false);
    expect(receipts.columns.get("file_key").notNull).toBe(true);
    expect(receipts.columns.get("uploaded_by").notNull).toBe(true);
    expect(receipts.columns.get("created_at").notNull).toBe(true);
    expect(receipts.columns.get("declared_amount").notNull).toBe(true);
    expect(receipts.columns.get("transfer_date").notNull).toBe(false);
    expect(receipts.columns.get("transaction_ref").notNull).toBe(false);

    const ledger = tableConfig(goldLedger);
    expect(enumValues(ledger.columns.get("type"))).toEqual([
      "plan",
      "purchased",
      "manual",
    ]);
    for (const name of [
      "owner_id",
      "type",
      "amount",
      "source",
      "subscription_id",
      "payment_request_id",
      "skill_execution_ref",
      "expires_at",
      "reason",
    ]) {
      expect(ledger.columns.has(name), `gold_ledger.${name}`).toBe(true);
    }
    expect(ledger.columns.get("amount").notNull).toBe(true);
    expect(ledger.columns.get("expires_at").notNull).toBe(false);
    expect(ledger.columns.get("reason").notNull).toBe(false);

    const audit = tableConfig(auditLogs);
    for (const name of [
      "actor_id",
      "actor_role",
      "action",
      "target_type",
      "target_id",
      "before_json",
      "after_json",
      "reason",
      "created_at",
    ]) {
      expect(audit.columns.has(name), `audit_logs.${name}`).toBe(true);
    }
    expect(audit.columns.get("action").notNull).toBe(true);
    expect(audit.columns.get("target_type").notNull).toBe(true);
    expect(audit.columns.get("before_json").notNull).toBe(false);
    expect(audit.columns.get("after_json").notNull).toBe(false);
  });
});

describe("plan catalog seed", () => {
  it("seeds the approved plans with Arabic names, null en/fr, draft status and null prices", () => {
    expect(PLAN_SEEDS.map(plan => plan.code)).toEqual([
      "free",
      "trial",
      "18k",
      "21k",
      "24k",
      "enterprise",
    ]);
    const byCode = new Map(PLAN_SEEDS.map(plan => [plan.code, plan]));
    expect(byCode.get("free")).toMatchObject({
      nameAr: "كاشف الذهب",
      maxStores: 1,
      maxVisibleProducts: 10,
      maxVisibleOrdersPerMonth: 10,
      maxLandingPages: 1,
      planGold: 0,
    });
    expect(byCode.get("trial")).toMatchObject({
      nameAr: "التجربة",
      durationDays: 10,
      planGold: 100,
      maxStores: null,
      maxVisibleProducts: null,
      maxVisibleOrdersPerMonth: null,
      maxLandingPages: null,
    });
    expect(byCode.get("18k")).toMatchObject({
      maxStores: 3,
      maxVisibleProducts: 100,
      maxVisibleOrdersPerMonth: 500,
      maxLandingPages: 5,
      planGold: 100,
    });
    expect(byCode.get("21k")).toMatchObject({
      maxStores: 3,
      maxVisibleProducts: 300,
      maxVisibleOrdersPerMonth: 1500,
      maxLandingPages: 15,
      planGold: 300,
    });
    expect(byCode.get("24k")).toMatchObject({
      maxStores: 3,
      maxVisibleProducts: 1000,
      maxVisibleOrdersPerMonth: 5000,
      maxLandingPages: 50,
      planGold: 600,
    });
    expect(byCode.get("enterprise")).toMatchObject({
      maxStores: 20,
      maxVisibleProducts: null,
      maxVisibleOrdersPerMonth: null,
      maxLandingPages: null,
      planGold: null,
    });

    for (const plan of PLAN_SEEDS) {
      expect(plan.status).toBe("draft");
      expect(plan.priceMonthly).toBeNull();
      expect(plan.priceYearly).toBeNull();
      expect(plan.nameAr.length).toBeGreaterThan(0);
      expect(plan.nameEn).toBeNull();
      expect(plan.nameFr).toBeNull();
      expect(plan.descriptionAr).toBeNull();
      expect(plan.descriptionEn).toBeNull();
      expect(plan.descriptionFr).toBeNull();
      expect(plan.maxTemplates).toBeNull();
      expect(plan.maxDeliveryAccounts).toBeNull();
      expect(plan.maxPixels).toBeNull();
      expect(plan.maxConfirmationAccounts).toBeNull();
      expect(plan.maxCustomDomains).toBeNull();
      expect(plan.features).toBeNull();
    }
  });

  it("seeds the six monthly addons with approved prices and no invented gold boxes", () => {
    expect(ADDON_SEEDS.map(addon => [addon.code, addon.priceMonthly])).toEqual([
      ["extra_store", "500.00"],
      ["extra_products_50", "300.00"],
      ["extra_orders_200", "400.00"],
      ["extra_landing_pages_5", "300.00"],
      ["extra_confirmation_account", "700.00"],
      ["custom_domain", "300.00"],
    ]);
    expect(ADDON_SEEDS.map(addon => addon.nameAr)).toEqual([
      "متجر زائد",
      "منتجات +50",
      "طلبات +200",
      "صفحات بيع +5",
      "حساب تأكيد ومتابعة",
      "دومين خاص",
    ]);
    for (const addon of ADDON_SEEDS) {
      expect(addon.status).toBe("draft");
      expect(addon.nameEn).toBeNull();
      expect(addon.nameFr).toBeNull();
      expect(addon.descriptionAr).toBeNull();
    }
    expect(GOLD_BOX_SEEDS).toHaveLength(0);
  });

  it("is idempotent and never duplicates plans or addons", async () => {
    const rows = new Map<string, Set<string>>([
      ["plans", new Set()],
      ["addons", new Set()],
    ]);
    const paramsByCode = new Map<string, unknown[]>();
    const executor: SeedExecutor = {
      async execute(sql, params = []) {
        const table = sql.includes("INTO plans") ? "plans" : "addons";
        const code = String(params[0]);
        paramsByCode.set(code, params);
        const existing = rows.get(table)!;
        if (existing.has(code)) return [{ affectedRows: 0 }, undefined];
        existing.add(code);
        return [{ affectedRows: 1 }, undefined];
      },
    };

    const first = await seedPlanCatalog(executor);
    expect(first).toEqual({ plansInserted: 6, addonsInserted: 6 });
    const second = await seedPlanCatalog(executor);
    expect(second).toEqual({ plansInserted: 0, addonsInserted: 0 });
    expect(rows.get("plans")!.size).toBe(6);
    expect(rows.get("addons")!.size).toBe(6);
    expect(new Set(PLAN_SEEDS.map(plan => plan.code)).size).toBe(6);
    expect(new Set(ADDON_SEEDS.map(addon => addon.code)).size).toBe(6);

    const freeParams = paramsByCode.get("free")!;
    expect(freeParams[0]).toBe("free");
    expect(freeParams[1]).toBe("كاشف الذهب");
    expect(freeParams[2]).toBeNull();
    expect(freeParams[3]).toBeNull();
    expect(freeParams[7]).toBe("draft");
    expect(freeParams[8]).toBeNull();
    expect(freeParams[9]).toBeNull();

    const addonParams = paramsByCode.get("extra_store")!;
    expect(addonParams[1]).toBe("متجر زائد");
    expect(addonParams[2]).toBeNull();
    expect(addonParams[3]).toBeNull();
    expect(addonParams[8]).toBe("500.00");
  });
});

describe("phase 1A migration", () => {
  const migrationPath = join("drizzle", "0072_onboarding_plan_foundation.sql");
  const sql = readFileSync(migrationPath, "utf8");
  const journal = JSON.parse(
    readFileSync(join("drizzle", "meta", "_journal.json"), "utf8")
  );
  const entry = journal.entries[journal.entries.length - 1];

  it("is a single additive migration registered in the journal", () => {
    expect(entry.tag).toBe("0072_onboarding_plan_foundation");
    expect(existsSync(join("drizzle", "meta", "0072_snapshot.json"))).toBe(true);
    const bytes = readFileSync(migrationPath);
    expect(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf).toBe(
      false
    );
    expect(sql).not.toMatch(/ADD\s+(COLUMN\s+)?IF\s+NOT\s+EXISTS/i);
  });

  it("creates all phase 1A tables with the required enums", () => {
    for (const table of [
      "plans",
      "addons",
      "gold_boxes",
      "subscriptions",
      "subscription_addons",
      "payment_requests",
      "payment_request_items",
      "payment_receipts",
      "gold_ledger",
      "audit_logs",
    ]) {
      expect(sql).toContain(`CREATE TABLE \`${table}\``);
    }
    expect(sql).toContain(
      "ALTER TABLE `users` MODIFY COLUMN `role` enum('merchant','super_admin','user','admin') NOT NULL DEFAULT 'merchant'"
    );
    expect(sql).toContain(
      "`store_status` enum('draft','active','suspended','archived') DEFAULT 'draft' NOT NULL"
    );
    expect(sql).toContain(
      "`store_locale` enum('ar','en','fr') DEFAULT 'ar' NOT NULL"
    );
    expect(sql).toContain(
      "`preferred_locale` enum('ar','en','fr') DEFAULT 'ar' NOT NULL"
    );
    expect(sql).toContain(
      "`onboarding_status` enum('not_started','in_progress','completed') DEFAULT 'not_started' NOT NULL"
    );
    expect(sql).toContain(
      "`status` enum('draft','trialing','active','grace','expired','cancelled','suspended')"
    );
    expect(sql).toContain(
      "`status` enum('pending_payment','awaiting_review','approved','rejected','expired','cancelled')"
    );
    expect(sql).toContain(
      "`review_status` enum('pending','approved','rejected')"
    );
    expect(sql).toContain("`rejection_reason_code` varchar(64)");
    expect(sql).toContain("`rejection_note` text");
    expect(sql).toContain("`reviewed_by` int");
    expect(sql).toContain("`updated_at` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP");
    expect(sql).toContain("`file_key` varchar(1024) NOT NULL");
    expect(sql).toContain("`uploaded_by` int NOT NULL");
    expect(sql).not.toContain("`file_url`");
    expect(sql).toContain("`description_ar` text,\n\t`description_en` text,\n\t`description_fr` text,\n\t`quantity` int");
    expect(sql).toContain("`target_type` varchar(64) NOT NULL");
    expect(sql).toContain("UNIQUE(`code`)");
    expect(sql).toContain(
      "CONSTRAINT `payment_requests_reference_unique` UNIQUE(`reference`)"
    );
    for (const index of [
      "subscriptions_owner_idx",
      "payment_requests_owner_idx",
      "payment_requests_status_idx",
      "gold_ledger_owner_idx",
      "gold_ledger_type_idx",
      "gold_ledger_expires_at_idx",
      "audit_logs_target_idx",
      "audit_logs_actor_idx",
      "audit_logs_created_at_idx",
    ]) {
      expect(sql).toContain(`CREATE INDEX \`${index}\``);
    }
  });

  it("backfills store status/locale and onboarding for existing owners safely", () => {
    expect(sql).toContain(
      "UPDATE `stores`\nSET `store_status` = CASE\n\tWHEN `isActive` = 1 THEN 'active'\n\tELSE 'draft'\nEND"
    );
    expect(sql).toContain("WHEN LOWER(`language`) LIKE 'fr%' THEN 'fr'");
    expect(sql).toContain("WHEN LOWER(`language`) LIKE 'en%' THEN 'en'");
    expect(sql).toContain(
      "UPDATE `users`\nSET `onboarding_status` = 'completed'\nWHERE EXISTS (\n\tSELECT 1 FROM `stores` WHERE `stores`.`ownerId` = `users`.`id`\n)"
    );
    expect(sql).not.toContain("DELETE FROM");
    expect(sql).not.toContain("DROP TABLE");
  });
});
