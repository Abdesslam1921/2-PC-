export type OrderConfirmationItem = {
  title: string;
  variantLabel?: string | null;
  quantity: number | string;
  unitPrice: number | string;
};

export type OrderConfirmationInput = {
  storeName: string;
  deliveryMethod: "home" | "office";
  deliveryFee: number | string;
  total: number | string;
  wilaya?: string | null;
  municipality?: string | null;
  address?: string | null;
  customerName?: string | null;
  items: OrderConfirmationItem[];
};

export type OrderConfirmationTexts = {
  message: string;
  callScript: string;
  missingFields: string[];
};

function asText(value: unknown): string {
  return String(value ?? "").trim();
}

function isZero(value: unknown): boolean {
  return Number(value) === 0;
}

function itemLine(item: OrderConfirmationItem): string {
  const variant = asText(item.variantLabel);
  const suffix = variant ? ` (${variant})` : "";
  return `- ${asText(item.title)}${suffix} × ${asText(item.quantity)} — ${asText(item.unitPrice)} د.ج`;
}

export function buildOrderConfirmationTexts(
  input: OrderConfirmationInput
): OrderConfirmationTexts {
  const storeName = asText(input.storeName);
  const deliveryLabel =
    input.deliveryMethod === "home" ? "توصيل للمنزل" : "استلام من المكتب";
  const deliveryText = isZero(input.deliveryFee)
    ? "مجاني"
    : `${asText(input.deliveryFee)} د.ج`;
  const totalText = `${asText(input.total)} د.ج`;

  const missingFields: string[] = [];
  if (!asText(input.customerName)) missingFields.push("الاسم");
  if (!asText(input.wilaya)) missingFields.push("الولاية");
  if (!asText(input.municipality)) missingFields.push("البلدية");
  if (!asText(input.address)) missingFields.push("العنوان");
  if (!input.items.length) missingFields.push("المنتجات");

  const itemLines = input.items.map(itemLine).join("\n");
  const locationParts = [asText(input.wilaya), asText(input.municipality), asText(input.address)].filter(
    Boolean
  );
  const locationLine = locationParts.length ? locationParts.join("، ") : "";

  const messageParts: string[] = [];
  messageParts.push(`مرحبًا، أنا من ${storeName}.`);
  if (itemLines) messageParts.push(`طلبت:\n${itemLines}`);
  messageParts.push(
    `التوصيل: ${deliveryLabel} — ${deliveryText}. المجموع عند الاستلام: ${totalText}.`
  );
  if (locationLine) messageParts.push(`العنوان: ${locationLine}.`);
  messageParts.push("نأكد الطلب ونبعثوه؟");

  const callParts: string[] = [];
  callParts.push(`أنا من ${storeName}.`);
  if (itemLines) callParts.push(`طلبت:\n${itemLines}`);
  callParts.push(
    `الخيار والكمية والسعر والتوصيل والمجموع: ${deliveryLabel}، ${deliveryText}، المجموع ${totalText}.`
  );
  if (locationLine) callParts.push(`العنوان حرفيا: ${locationLine}.`);
  callParts.push("نأكد الطلب ونبعثوه؟");

  return {
    message: messageParts.join("\n"),
    callScript: callParts.join("\n"),
    missingFields,
  };
}
