import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import {
  generateLandingDraft,
  generateLandingScenes,
  type GeneratedLandingScene,
} from "../server/landingGeneration";
import { getStoreProductById, listStoreProducts } from "../server/db";
import {
  assertAiFeatureReady,
  resolveAiFeature,
} from "../server/_core/ai/features";
import { sanitizeStorageKey } from "../server/_core/storagePaths";

/**
 * Runs the landing generator (copy + scene images) on a REAL product from the
 * database in Arabic/Darija, prints the sample and estimated cost, and writes
 * the result to docs/ai-landing-sample.md.
 *
 * It is READ-ONLY on store data: it never creates/updates DB rows for the
 * store. Generated sample images are stored under generated/<image-store>/ in
 * file_storage, with a separate sample scope (default 990001) so the real
 * store's asset folder is not touched.
 *
 * Usage: pnpm ai:landing-sample [--store 30001] [--product <id>] [--length short|medium|long] [--no-images] [--image-store 990001]
 * Requires AI_FEATURES_ENABLED=true, LANDING_AI_ENABLED=true, (LANDING_IMAGE_ENABLED=true for images)
 * and GEMINI_API_KEY (or per-feature keys) on the server.
 */

const OUT_PATH = path.resolve(process.cwd(), "docs", "ai-landing-sample.md");

const TEXT_PRICES_USD_PER_MTOK: Array<{
  from: string;
  input: number;
  output: number;
}> = [
  { from: "2027-01-01", input: 1.5, output: 7.5 },
  { from: "2026-01-01", input: 0.75, output: 3.75 },
];

// Gemini 3.1 Flash-Lite Image: $30 per 1M image tokens ≈ $0.0336 per 1K image.
const IMAGE_OUTPUT_USD_PER_IMAGE_1K = 0.0336;

function textPrice(now = new Date()) {
  for (const tier of TEXT_PRICES_USD_PER_MTOK) {
    if (now >= new Date(`${tier.from}T00:00:00Z`)) return tier;
  }
  return TEXT_PRICES_USD_PER_MTOK[TEXT_PRICES_USD_PER_MTOK.length - 1];
}

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function main() {
  const storeId = Number(arg("store", "30001"));
  const length = arg("length", "medium") as "short" | "medium" | "long";
  const productArg = arg("product", "");
  const withImages = !process.argv.includes("--no-images");
  const imageStoreId = Number(arg("image-store", "990001"));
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
    const candidates = Array.from(
      new Set([
        sanitizeStorageKey(image.storageKey) ?? "",
        (sanitizeStorageKey(image.storageKey) ?? "").replace("products/1/", "products/"),
      ])
    );
    return candidates.some(
      key =>
        key.length > 0 &&
        fs.existsSync(path.resolve(process.cwd(), "file_storage", key))
    );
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
  const price = textPrice();
  const inputCost = usage ? (usage.prompt_tokens / 1_000_000) * price.input : null;
  const outputCost = usage ? (usage.completion_tokens / 1_000_000) * price.output : null;
  const textCostUsd =
    inputCost != null && outputCost != null ? inputCost + outputCost : null;

  let scenes: GeneratedLandingScene[] = [];
  let imageError: string | null = null;
  let imageElapsedMs = 0;
  if (withImages) {
    const imageStartedAt = Date.now();
    try {
      if (!result.referenceImageUrl) {
        throw new Error("لا يوجد مرجع صورة للمنتج لتوليد المشاهد.");
      }
      scenes = await generateLandingScenes({
        referenceImageUrl: result.referenceImageUrl,
        sections: result.draft.sections,
        designSystem: result.draft.designSystem,
        storeId: imageStoreId,
      });
    } catch (error) {
      imageError = error instanceof Error ? error.message : String(error);
    }
    imageElapsedMs = Date.now() - imageStartedAt;
  }
  const imageCostUsd = scenes.length * IMAGE_OUTPUT_USD_PER_IMAGE_1K;
  const totalCostUsd =
    textCostUsd != null && imageError == null ? textCostUsd + imageCostUsd : textCostUsd;

  const sceneFilePaths = scenes.map(scene => {
    const raw = scene.url.split("?")[0];
    if (raw.startsWith("/manus-storage/")) {
      return path.join(
        process.cwd(),
        "file_storage",
        decodeURIComponent(raw.slice("/manus-storage/".length))
      );
    }
    return raw;
  });

  const md = [
    "# عينة مولد الـlanding على منتج حقيقي (بالعربية/الدارجة)",
    "",
    `- التاريخ: ${new Date().toISOString()}`,
    `- المتجر: ${storeId} · المنتج: ${product.id} — ${product.title}`,
    `- المدة المطلوبة: ${length} · اللهجة: dz-ar`,
    `- نموذج النصوص: ${resolved.provider}/${resolved.model} (فعليًا رد: ${result.model})`,
    `- التوكن حسب المزوّد: ${usage ? `${usage.prompt_tokens} إدخال / ${usage.completion_tokens} إخراج` : "غير متوفر في رد المزود"}`,
    `- تكلفة النصوص التقديرية: ${textCostUsd != null ? `$${textCostUsd.toFixed(6)}` : "غير متوفرة (لا usage)"} (gemini-3.8-flash: $${price.input}/M إدخال · $${price.output}/M إخراج)`,
    `- زمن النصوص: ${elapsedMs}ms`,
    withImages
      ? `- الصور: ${scenes.length} مشهد · نطاق الحفظ التجريبي: generated/${imageStoreId} · زمن الصور: ${imageElapsedMs}ms${imageError ? ` · فشل الصور: ${imageError}` : ""}`
      : "- الصور: متخطاة (--no-images)",
    withImages && scenes.length > 0
      ? `- تكلفة الصور التقديرية: $${imageCostUsd.toFixed(6)} (≈ $${IMAGE_OUTPUT_USD_PER_IMAGE_1K} لكل صورة 1K؛ لا تشمل توكن إدخال الصورة المرجعية)`
      : null,
    totalCostUsd != null
      ? `- **إجمالي التكلفة التقديرية: $${totalCostUsd.toFixed(6)}** (تقريبي؛ الفاتورة الفعلية قد تشمل توكن إدخال الصور)`
      : null,
    "",
    "> عينة تجريبية: لا تُنشئ/تعدّل أي صف في قاعدة بيانات المتجر. التوليد يقرأ المنتج فقط ويكتب الصور المولدة تحت نطاق تجريبي منفصل.",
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
    "## الصور المولدة",
    "",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const scenesMd =
    scenes.length > 0
      ? scenes
          .map(
            (scene, index) =>
              `### مشهد ${index + 1} — ${scene.url}\n\n- الملف: \`${sceneFilePaths[index]}\`\n- الوصف: ${scene.prompt.slice(0, 180)}...\n`
          )
          .join("\n")
      : imageError
        ? `فشل توليد الصور: ${imageError}\n`
        : "لم تُولَّد صور.\n";

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md + "\n" + scenesMd + "\n", "utf8");
  console.log(`Model: ${result.model}`);
  console.log(
    `Usage: ${usage ? `${usage.prompt_tokens} in / ${usage.completion_tokens} out` : "n/a"} · estimated text cost: ${textCostUsd != null ? `$${textCostUsd.toFixed(6)}` : "n/a"}`
  );
  console.log(`Sections: ${result.draft.sections.length}`);
  console.log(
    withImages
      ? `Images: ${scenes.length}${imageError ? ` (error: ${imageError})` : ""} · estimated image cost: $${imageCostUsd.toFixed(6)}`
      : "Images: skipped"
  );
  if (scenes.length > 0) {
    scenes.forEach((scene, index) => {
      console.log(`  [${index + 1}] ${scene.url} -> ${sceneFilePaths[index]}`);
    });
  }
  if (totalCostUsd != null) {
    console.log(`Estimated total cost: $${totalCostUsd.toFixed(6)}`);
  }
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
