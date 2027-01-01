export type PlanSeed = {
  code: string;
  nameAr: string;
  nameEn: null;
  nameFr: null;
  descriptionAr: null;
  descriptionEn: null;
  descriptionFr: null;
  status: "draft";
  priceMonthly: null;
  priceYearly: null;
  durationDays: number | null;
  maxStores: number | null;
  maxVisibleProducts: number | null;
  maxVisibleOrdersPerMonth: number | null;
  maxLandingPages: number | null;
  planGold: number | null;
  maxTemplates: null;
  maxDeliveryAccounts: null;
  maxPixels: null;
  maxConfirmationAccounts: null;
  maxCustomDomains: null;
  features: null;
};

export type AddonSeed = {
  code: string;
  nameAr: string;
  nameEn: null;
  nameFr: null;
  descriptionAr: null;
  descriptionEn: null;
  descriptionFr: null;
  status: "draft";
  priceMonthly: string;
};

export const PLAN_SEEDS: readonly PlanSeed[] = [
  {
    code: "free",
    nameAr: "كاشف الذهب",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: null,
    maxStores: 1,
    maxVisibleProducts: 10,
    maxVisibleOrdersPerMonth: 10,
    maxLandingPages: 1,
    planGold: 0,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
  {
    code: "trial",
    nameAr: "التجربة",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: 10,
    maxStores: null,
    maxVisibleProducts: null,
    maxVisibleOrdersPerMonth: null,
    maxLandingPages: null,
    planGold: 100,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
  {
    code: "18k",
    nameAr: "18K",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: null,
    maxStores: 3,
    maxVisibleProducts: 100,
    maxVisibleOrdersPerMonth: 500,
    maxLandingPages: 5,
    planGold: 100,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
  {
    code: "21k",
    nameAr: "21K",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: null,
    maxStores: 3,
    maxVisibleProducts: 300,
    maxVisibleOrdersPerMonth: 1500,
    maxLandingPages: 15,
    planGold: 300,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
  {
    code: "24k",
    nameAr: "24K",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: null,
    maxStores: 3,
    maxVisibleProducts: 1000,
    maxVisibleOrdersPerMonth: 5000,
    maxLandingPages: 50,
    planGold: 600,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
  {
    code: "enterprise",
    nameAr: "Enterprise",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: null,
    priceYearly: null,
    durationDays: null,
    maxStores: 20,
    maxVisibleProducts: null,
    maxVisibleOrdersPerMonth: null,
    maxLandingPages: null,
    planGold: null,
    maxTemplates: null,
    maxDeliveryAccounts: null,
    maxPixels: null,
    maxConfirmationAccounts: null,
    maxCustomDomains: null,
    features: null,
  },
];

export const ADDON_SEEDS: readonly AddonSeed[] = [
  {
    code: "extra_store",
    nameAr: "متجر زائد",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "500.00",
  },
  {
    code: "extra_products_50",
    nameAr: "منتجات +50",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "300.00",
  },
  {
    code: "extra_orders_200",
    nameAr: "طلبات +200",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "400.00",
  },
  {
    code: "extra_landing_pages_5",
    nameAr: "صفحات بيع +5",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "300.00",
  },
  {
    code: "extra_confirmation_account",
    nameAr: "حساب تأكيد ومتابعة",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "700.00",
  },
  {
    code: "custom_domain",
    nameAr: "دومين خاص",
    nameEn: null,
    nameFr: null,
    descriptionAr: null,
    descriptionEn: null,
    descriptionFr: null,
    status: "draft",
    priceMonthly: "300.00",
  },
];

export const GOLD_BOX_SEEDS = [] as const;

export type SeedExecutionResult = { affectedRows?: number };
export type SeedExecutor = {
  execute(
    sql: string,
    params?: unknown[]
  ): Promise<[SeedExecutionResult, unknown]>;
};

const INSERT_PLAN_SQL = `INSERT IGNORE INTO plans (
  code, name_ar, name_en, name_fr,
  description_ar, description_en, description_fr,
  status, price_monthly, price_yearly, duration_days,
  max_stores, max_visible_products, max_visible_orders_per_month,
  max_landing_pages, plan_gold, max_templates, max_delivery_accounts,
  max_pixels, max_confirmation_accounts, max_custom_domains, features
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const INSERT_ADDON_SQL = `INSERT IGNORE INTO addons (
  code, name_ar, name_en, name_fr,
  description_ar, description_en, description_fr,
  status, price_monthly
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export async function seedPlanCatalog(db: SeedExecutor): Promise<{
  plansInserted: number;
  addonsInserted: number;
}> {
  let plansInserted = 0;
  for (const plan of PLAN_SEEDS) {
    const [result] = await db.execute(INSERT_PLAN_SQL, [
      plan.code,
      plan.nameAr,
      plan.nameEn,
      plan.nameFr,
      plan.descriptionAr,
      plan.descriptionEn,
      plan.descriptionFr,
      plan.status,
      plan.priceMonthly,
      plan.priceYearly,
      plan.durationDays,
      plan.maxStores,
      plan.maxVisibleProducts,
      plan.maxVisibleOrdersPerMonth,
      plan.maxLandingPages,
      plan.planGold,
      plan.maxTemplates,
      plan.maxDeliveryAccounts,
      plan.maxPixels,
      plan.maxConfirmationAccounts,
      plan.maxCustomDomains,
      plan.features,
    ]);
    plansInserted += Number(result.affectedRows ?? 0);
  }

  let addonsInserted = 0;
  for (const addon of ADDON_SEEDS) {
    const [result] = await db.execute(INSERT_ADDON_SQL, [
      addon.code,
      addon.nameAr,
      addon.nameEn,
      addon.nameFr,
      addon.descriptionAr,
      addon.descriptionEn,
      addon.descriptionFr,
      addon.status,
      addon.priceMonthly,
    ]);
    addonsInserted += Number(result.affectedRows ?? 0);
  }

  return { plansInserted, addonsInserted };
}
