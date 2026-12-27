import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { generateLandingDraft } from "../server/landingGeneration";
import { getStoreProductById, listStoreProducts } from "../server/db";
import { resolveAiFeature, assertAiFeatureReady } from "../server/_core/ai/features";
import { sanitizeStorageKey } from "../server/_core/storagePaths";

/**
 * Runs the landing copy generator on a REAL product from the database in Arabic,
 * prints the sample draft and an estimated text-model cost, and writes the
 * sample to docs/ai-landing-sample.md. No images are generated.
 *
 * Usage: pnpm ai:landing-sample [--store 30001] [--product <id>] [--length short|medium|long]
 * Requires LANDING_AI_ENABLED=true and GEMINI_API_KEY (or LANDING_AI_API_KEY) on the server.
 */

const OUT_PATH = path.resolve(process.cwd(), "docs", "ai-landing-sample.md");

const HEAVY_PRICES_USD_PER_MTOK: Array<{
  from: string;
  input: number;
  output: number;
}> = [
  { from: "2027-01-01", input: 1.5, output: 7.5 },
  { from: "2026-01-01", input: 0.75, output: 3.75 },
];

function heavyPrice(now = new Date()) {
  for (const tier of HEAVY_PRICES_USD_PER_MTOK) {
    if (now >= new Date(`${tier.from}T00:00:00Z`)) return tier;
  }
  return HEAVY_PRICES_USD_PER_MTOK[HEAVY_PRICES_USD_PER_MTOK.length - 1];
}

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function main() {
  const storeId = Number(arg("store", "30001"));
  const length = arg("length", "medium") as "short" | "medium" | "long";
  const productArg = arg("product", "");
  const outPath = OUT_PATH;

  const resolved = resolveAiFeature("landing_ai");
  if (resolved.apiKeySource === "missing" || resolved.provider !== "google") {
    const message =
      "لا يمكن تشغيل عينة مولد الـlanding: مفتاح Google Gemini غير مضبوط على الخادم. " +
      "أضف GEMINI_API_KEY=<مفتاحك> في ملف .env على السيرفر (أو LANDING_AI_API_KEY)، " +
      "واضبط LANDING_AI_ENABLED=true ثم أعد المحاولة. لا تضع المفتاح في أي متغير VITE_*.";
    console.error(message);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      `# عينة مولد الـlanding\n\n- التاريخ: ${new Date().toISOString()}\n- الحالة: لم تُشغَّل — المفتاح ناقص.\n\n${message}\n`,
      "utf8"
    );
    process.exitCode = 1;
    return;
  }
  assertAiFeatureReady("landing_ai");

  const imageAvailable = (image: { url: string; storageKey: string }) => {
    if (/^https?:\/\//i.test(image.url)) return true;
    const filePath = path.resolve(
      process.cwd(),
      "file_storage",
      sanitizeStorageKey(image.storageKey) ?? ""
    );
    return fs.existsSync(filePath);
  };

  let productId = productArg ? Number(productArg) : 0;
  if (!productId) {
    const products = await listStoreProducts(storeId);
    let firstWithImage: number | null = null;
    for (const candidate of products) {
      const detailed = await getStoreProductById(storeId, candidate.id);
      if (!detailed || !detailed.images.some(imageAvailable)) continue;
      if (firstWithImage == null) firstWithImage = detailed.id;
      if (/[\u0600-\u06FF]/.test(detailed.title || "")) {
        productId = detailed.id;
        break;
      }
    }
    if (!productId && firstWithImage != null) productId = firstWithImage;
  }
  if (!productId) {
    throw new Error(`لا يوجد منتج بصور في المتجر ${storeId}.`);
  }
  const product = await getStoreProductById(storeId, productId);
  if (!product) throw new Error(`المنتج ${productId} غير موجود في المتجر ${storeId}.`);
  if (!product.images.length) throw new Error("المنتج بلا صور أصلية.");

  console.log(`Product: ${product.id} — ${product.title} (store ${storeId})`);
  const startedAt = Date.now();
  const result = await generateLandingDraft({
    product: {
      title: product.title,
      description: product.description,
      productType: product.productType,
      collectionName: product.collectionName,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      images: product.images.map(image => ({
        url: image.url,
        storageKey: image.storageKey,
        altText: image.altText,
      })),
      variants: product.variants.map(variant => ({
        color: variant.color,
        size: variant.size,
        price: variant.price,
        available: variant.available,
      })),
    },
    length,
    locale: "dz-ar",
  });
  const elapsedMs = Date.now() - startedAt;
  const usage = result.usage;
  const price = heavyPrice();
  const inputCost = usage ? (usage.prompt_tokens / 1_000_000) * price.input : null;
  const outputCost = usage ? (usage.completion_tokens / 1_000_000) * price.output : null;
  const totalCost = inputCost != null && outputCost != null ? inputCost + outputCost : null;

  const md = [
    "# عينة مولد الـlanding على منتج حقيقي (بالعربية/الدارجة)",
    "",
    `- التاريخ: ${new Date().toISOString()}`,
    `- المتجر: ${storeId} · المنتج: ${product.id} — ${product.title}`,
    `- المدة المطلوبة: ${length} · اللهجة: dz-ar`,
    `- النموذج: ${resolved.provider}/${resolved.model} (فعليًا رد: ${result.model})`,
    `- التوكن حسب المزوّد: ${usage ? `${usage.prompt_tokens} إدخال / ${usage.completion_tokens} إخراج` : "غير متوفر في رد المزود"}`,
    `- التكلفة التقديرية للنصوص فقط: ${totalCost != null ? `$${totalCost.toFixed(6)}` : "غير متوفرة (لا usage)"} (سعر gemini-3.8-flash: $${price.input}/M إدخال · $${price.output}/M إخراج)`,
    `- زمن التوليد: ${elapsedMs}ms`,
    "",
    "> ملاحظة: هذه عينة النصوص والتصميم فقط (بدون توليد صور المشاهد). الصور تُحسب منفصلة على نموذج الصور.",
    "",
    "## designSystem",
    "",
    "```json",
    JSON.stringify(result.draft.designSystem, null, 2),
    "```",
    "",
    "## sections",
    "",
    "```json",
    JSON.stringify(result.draft.sections, null, 2),
    "```",
    "",
  ].join("\n");

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md, "utf8");
  console.log(`Product: ${product.id} — ${product.title}`);
  console.log(`Model: ${result.model}`);
  console.log(
    `Usage: ${usage ? `${usage.prompt_tokens} in / ${usage.completion_tokens} out` : "n/a"} · estimated text cost: ${totalCost != null ? `$${totalCost.toFixed(6)}` : "n/a"}`
  );
  console.log(`Sections: ${result.draft.sections.length}`);
  console.log(`Wrote ${outPath}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    try {
      fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
      fs.writeFileSync(
        OUT_PATH,
        `# عينة مولد الـlanding\n\n- التاريخ: ${new Date().toISOString()}\n- الحالة: فشل التوليد.\n- الخطأ: ${message}\n\n> إن كان الخطأ يتعلق بالمفتاح، ضع مفتاح Google Gemini الصحيح في GEMINI_API_KEY داخل .env على السيرفر (أو LANDING_AI_API_KEY) واضبط LANDING_AI_ENABLED=true ثم أعد المحاولة.\n`,
        "utf8"
      );
    } catch {
      // ignore file write errors
    }
    process.exit(1);
  });
