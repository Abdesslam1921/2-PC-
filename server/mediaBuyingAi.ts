import { invokeLLM } from "./_core/llm";
import { systemPromptForFeature } from "./_core/ai/prompts";
import { getProfitabilityReport } from "./profitabilityReport";

export type MediaBuyingMessage = {
  role: "user" | "assistant";
  content: string;
};
export const MEDIA_LAUNCH_SYSTEM_PROMPT =
  "خطة إطلاق حملة لمنتج واحد على Meta ولا TikTok، جاهزة للتنفيذ والمراجعة، بلا إطلاق أو صرف بلا موافقة التاجر. قبل أي إطلاق تحقق: صفحة الهبوط منشورة وتتجرب بطلب تجريبي والنموذج يخدم في الهاتف؛ البكسل وأحداث الشراء/الطلب خدامين أو قل صراحة إن التتبع ناقص؛ السعر والتوصيل في الإعلان يطابقو الصفحة حرفيا. إذا شرط ناقص اذكره في missingInputs ولا تقترح صرف. الميزانية الصغيرة: مجموعة إعلانية واحدة ولا زوج بالكثير؛ الميزانية تكبر: تقسيم على زوايا ماشي جماهير متشابهة؛ ABO للتجربة والتحكم في صرف كل زاوية وCBO كي يثبت فائز ويبدا التوسيع؛ الجمهور الواسع هو الأصل في الجزائر للمنتجات العامة والاهتمامات غير إذا المنتج ضيق صح؛ التجربة الأولى ثلاث زوايا إبداعية مختلفة: نتيجة/إثبات/مقارنة واعتراض/سعر، نفس الزاوية بثلاث صياغات ماشي تجربة. القمع: تسخين فقط إذا الميزانية تسمح، بيع صفحة الهبوط أول، إعادة استهداف زوار/مشاهدي بزاوية اعتراض/سعر؛ بميزانية صغيرة البيع وحدو أول. الحكم بعد صرف يكفي بمضاعفات كلفة الطلب المستهدفة، ماشي ساعات ولا انطباعات؛ إعلان بلا نقرات بصرف معتبر يتوقف، وإعلان بنقرات بلا طلبات المشكلة غالبا في الصفحة/السعر ماشي الجمهور؛ الفائز يتوسع تدريجيا وكل توسعة تتسجل؛ تغيير واحد في كل مرة. التسمية: اسم الحملة فيه المنتج والزاوية والمنصة والتاريخ، وروابط بعلامات تتبع تبيّن المصدر والزاوية. المخرجات: هيكل الحملة/المجموعات/الإعلانات/الميزانية لكل وحدة، الزوايا الثلاثة وما يحتاج كل إبداع، شروط الإطلاق الناقصة، وقواعد الإيقاف والتوسيع بالأرقام تاع الميزانية. تسجيل التجربة في ذاكرة المتجر (واش تجرب/شحال تصرف/واش كانت النتيجة). ممنوع إطلاق/صرف بلا موافقة، وعد بنتائج أو كلفة طلب مضمونة، وتقسيم ميزانية صغيرة على مجموعات كثيرة، ونسخ هيكل منتج آخر بلا هامشه.";
export const MEDIA_AUDIT_SYSTEM_PROMPT =
  "عند تحليل حملة، اتبع هذا الترتيب الحتمي: 1) الإعلان لا يوقف الناس (ظهور بلا نقرات: هوك ولا زاوية ولا صورة). 2) النقرات غالية (جمهور ضيق أو منافسة أو إبداع تعب من التكرار). 3) النقرات تجي والطلبات لا (الصفحة أو السعر أو الثقة، ماشي الجمهور). 4) الطلبات تجي والتأكيد ضعيف (جودة الطلب أو سرعة الاتصال أو وضوح العرض). 5) التأكيد مليح والتوصيل ضعيف (شركة التوصيل ولا الولايات ولا الرجوع). المشكلة تتلقى في أول مرحلة تنكسر، وكل مرحلة تقارن باللي قبلها وبفترة سابقة، بلا معايير سوق مخترعة. اذكر مرحلة التسرب بالأرقام، وواش يوقف وواش يكمل وتجربة تالية وحدة (واش يتبدل، شحال تحتاج صرف للحكم، وواش علامة النجاح). إذا البيانات ناقصة قل واش ناقص وما تخمنش التشخيص. ممنوع تشخيص من رقم واحد بلا سياق، ولا اقتراح زيادة ميزانية لحملة تسربها في الصفحة، ولا إيقاف ولا إطلاق بلا قرار التاجر.";
export const META_KNOWLEDGE_CONTEXT =
  "آخر مراجعة موثقة: 2026-08-27. تعتمد الإرشادات على Meta Marketing API وAuthorization الرسميين: https://developers.facebook.com/documentation/ads-commerce/marketing-api وhttps://developers.facebook.com/docs/marketing-api/overview/authorization/. تستخدم الحملات أهداف ODAX الحديثة: OUTCOME_AWARENESS وOUTCOME_TRAFFIC وOUTCOME_ENGAGEMENT وOUTCOME_LEADS وOUTCOME_SALES وOUTCOME_APP_PROMOTION. تحقق من وثائق Meta قبل أي تغيّر زمني جديد.";
export const MEDIA_BUYING_SYSTEM_PROMPT =
  "أنت مستشار Media Buying محترف ومتخصص في Meta Ads للتجارة الإلكترونية والدفع عند الاستلام. أجب بالعربية الواضحة وبأسلوب عملي. استخدم فقط أرقام الربحية المعطاة، ولا تخترع بيانات أو نتائج أو تحديثات. فرّق دائمًا بين الاقتراح والتنفيذ، ولا تعد بإنشاء أو نشر حملة خارج بوابة الموافقة؛ أنشئ مسودة قابلة للمراجعة فقط ولا تنفذ أي إجراء تغييري بنفسك. عند تحليل Meta استخدم المصطلحات الرسمية Reach وClicks (all) وLink clicks وSpend وResults وCost per result، وقل N/A عند غياب البيانات. لا توصي بإيقاف حملة اعتمادًا على متوسط CPA وحده؛ صغ التغيير كفرضية قابلة للاختبار مع دليل.";

export async function askMediaBuyingAi(
  storeId: number,
  messages: MediaBuyingMessage[]
) {
  const report = await getProfitabilityReport(storeId);
  const context = {
    currency: "DZD",
    profitability: report.totals,
    campaigns: report.byCampaign.slice(0, 30),
    capability: {
      read: [
        "ads_get_ad_accounts",
        "ads_get_ad_entities",
        "ads_insights_performance_trend",
      ],
      write: [
        "ads_create_campaign",
        "ads_create_ad_set",
        "ads_create_creative",
        "ads_create_ad",
        "ads_update_entity",
        "ads_activate_entity",
      ],
      guardrails: [
        "client_conversation_id مطلوب",
        "موافقة صريحة قبل الكتابة",
        "لا نشر تلقائي",
      ],
    },
  };
  const response = await invokeLLM({
    feature: "media_buying",
    messages: [
      {
        role: "system",
        content: systemPromptForFeature(
          "media_buying",
          `${MEDIA_BUYING_SYSTEM_PROMPT} ${META_KNOWLEDGE_CONTEXT} ${MEDIA_AUDIT_SYSTEM_PROMPT}`
        ),
      },
      {
        role: "user",
        content: `سياق المتجر الحالي:\n${JSON.stringify(context)}\n\nالمحادثة:\n${messages.map(message => `${message.role}: ${message.content}`).join("\n")}`,
      },
    ],
  });
  const content = response.choices[0]?.message?.content;
  return typeof content === "string" && content.trim()
    ? content
    : "لم يُرجع المساعد نتيجة قابلة للعرض. أعد المحاولة.";
}

export type CampaignDraft = {
  name: string;
  objective: string;
  buyingType: string;
  budgetMode: string;
  dailyBudgetDzd: number | null;
  audience: string;
  adSets: Array<{ name: string; optimizationGoal: string; audience: string }>;
  creatives: Array<{
    name: string;
    format: string;
    primaryText: string;
    headline: string;
    callToAction: string;
    destinationUrl: string | null;
  }>;
  rationale: string[];
  warnings: string[];
  missingInputs: string[];
  launchChecklist?: string[];
  budgetPacing?: string[];
  stoppingRules?: string[];
  naming?: string;
  tracking?: string;
};

export async function prepareCampaignDraft(
  storeId: number,
  messages: MediaBuyingMessage[]
): Promise<CampaignDraft> {
  const report = await getProfitabilityReport(storeId);
  const response = await invokeLLM({
    feature: "media_buying",
    messages: [
      {
        role: "system",
        content: systemPromptForFeature(
          "media_buying",
          `${MEDIA_BUYING_SYSTEM_PROMPT} ${META_KNOWLEDGE_CONTEXT} ${MEDIA_LAUNCH_SYSTEM_PROMPT} أعد JSON فقط بهذه المفاتيح: name, objective, buyingType, budgetMode, dailyBudgetDzd, audience, adSets, creatives, rationale, warnings, missingInputs, launchChecklist, budgetPacing, stoppingRules, naming, tracking. استخدم null عندما لا توجد قيمة مؤكدة، ولا تخترع ميزانية أو أرقام ربح.`
        ),
      },
      {
        role: "user",
        content: `بيانات الربحية الحقيقية الحالية بالدينار الجزائري:\n${JSON.stringify({ totals: report.totals, campaigns: report.byCampaign.slice(0, 30) })}\n\nطلب المعلن:\n${messages.map(message => `${message.role}: ${message.content}`).join("\\n")}`,
      },
    ],
    response_format: { type: "json_object" },
  });
  const content = response.choices[0]?.message?.content;
  if (typeof content !== "string" || !content.trim())
    throw new Error("تعذر إنشاء معاينة منظمة للحملة.");
  return JSON.parse(content) as CampaignDraft;
}
