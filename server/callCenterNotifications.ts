import { and, eq } from "drizzle-orm";
import {
  callCenterAgents,
  storeOrderItems,
  storeOrders,
} from "../drizzle/schema";
import { getDb, getGoogleOAuthConnection } from "./db";
import { ENV } from "./_core/env";

export type CallCenterNotificationEvent =
  | "new_order"
  | "status_change"
  | "cancelled"
  | "unresponsive"
  | "follow_up";
type EventKind = CallCenterNotificationEvent;
export type NotificationOrder = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: string;
  wilaya: string;
  deliveryMethod?: string;
  fulfillmentStatus?: string;
};

export type CallCenterAgentNotifyFlags = {
  notifyNewOrders: boolean;
  notifyStatusChanges: boolean;
  notifyCancelledOrders: boolean;
  notifyUnresponsiveOrders: boolean;
  notifyFollowUp: boolean;
};

export function isAgentSubscribedToEvent(
  agent: CallCenterAgentNotifyFlags,
  event: EventKind
) {
  switch (event) {
    case "new_order":
      return agent.notifyNewOrders;
    case "cancelled":
      return agent.notifyCancelledOrders;
    case "unresponsive":
      return agent.notifyUnresponsiveOrders;
    case "status_change":
      return agent.notifyStatusChanges;
    case "follow_up":
      return agent.notifyFollowUp;
  }
}

export function statusChangeEventFor(
  fulfillmentStatus: string
): EventKind {
  if (fulfillmentStatus === "cancelled") return "cancelled";
  if (
    ["customer_unresponsive", "phone_cancelled", "fake"].includes(
      fulfillmentStatus
    )
  )
    return "unresponsive";
  return "status_change";
}

async function accessToken(refreshToken: string) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: ENV.googleOAuthClientId,
      client_secret: ENV.googleOAuthClientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok)
    throw new Error(
      "تعذر تجديد تصريح Gmail. أعد ربط حساب Google من Connecteurs."
    );
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("لم تُرجع Google تصريح Gmail.");
  return data.access_token;
}

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export async function sendGmailMessage(
  refreshToken: string,
  sender: string,
  recipient: string,
  subject: string,
  body: string
) {
  const token = await accessToken(refreshToken);
  const raw = [
    `From: ${sender}`,
    `To: ${recipient}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=UTF-8",
    "MIME-Version: 1.0",
    "",
    body,
  ].join("\r\n");
  const response = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: encodeBase64Url(raw) }),
    }
  );
  if (!response.ok)
    throw new Error(
      "تعذر إرسال إشعار Gmail. تأكد من إعادة ربط Google ومنح صلاحية الإرسال."
    );
}

const statusLabel: Record<string, string> = {
  new: "جديد",
  review: "قيد المراجعة",
  confirmed: "مؤكد",
  processing: "قيد التحضير",
  at_carrier: "عند شركة التوصيل",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  cancelled: "ملغى",
  customer_unresponsive: "الزبون لا يرد",
  phone_cancelled: "الهاتف ملغى",
  fake: "مزيف",
};

export function buildCallCenterEmail(
  event: EventKind,
  order: NotificationOrder
) {
  const kindLabel =
    event === "new_order"
      ? "طلب جديد"
      : event === "cancelled"
        ? "طلب ملغى"
        : event === "unresponsive"
          ? "طلب يحتاج متابعة"
          : event === "status_change"
            ? "تحديث حالة طلب"
            : "متابعة طلب";
  const subject = `عبدو ستور · ${kindLabel} · ${order.orderNumber}`;
  const body = [
    `مرحبًا،`,
    `لديك ${kindLabel} مرتبط بأحد المنتجات المسموحة لحسابك في مركز الاتصال.`,
    "",
    `رقم الطلب: ${order.orderNumber}`,
    `الزبون: ${order.customerName}`,
    `الهاتف: ${order.customerPhone}`,
    `الولاية: ${order.wilaya}`,
    `الإجمالي: ${order.total} دج`,
    order.deliveryMethod
      ? `التوصيل: ${order.deliveryMethod === "office" ? "مكتب" : "منزل"}`
      : "",
    order.fulfillmentStatus
      ? `الحالة: ${statusLabel[order.fulfillmentStatus] ?? order.fulfillmentStatus}`
      : "",
    "",
    "يمكنك الدخول إلى لوحة مركز الاتصال لمتابعة الطلب.",
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, body };
}

export async function notifyCallCenterAgents(
  storeId: number,
  orderId: number,
  event: EventKind,
  order: NotificationOrder
) {
  const db = await getDb();
  if (!db) return { sent: 0, skipped: 0 };
  const assignedRows = await db
    .select({ agentId: storeOrderItems.confirmationAgentId })
    .from(storeOrderItems)
    .innerJoin(storeOrders, eq(storeOrderItems.orderId, storeOrders.id))
    .where(
      and(
        eq(storeOrderItems.orderId, orderId),
        eq(storeOrders.storeId, storeId)
      )
    );
  const assignedAgentId =
    assignedRows.find(
      row => typeof row.agentId === "number" && row.agentId > 0
    )?.agentId ?? null;
  if (!assignedAgentId) return { sent: 0, skipped: 0 };
  const [agent] = await db
    .select({
      id: callCenterAgents.id,
      email: callCenterAgents.email,
      enabled: callCenterAgents.enabled,
      notifyNewOrders: callCenterAgents.notifyNewOrders,
      notifyStatusChanges: callCenterAgents.notifyStatusChanges,
      notifyCancelledOrders: callCenterAgents.notifyCancelledOrders,
      notifyUnresponsiveOrders: callCenterAgents.notifyUnresponsiveOrders,
      notifyFollowUp: callCenterAgents.notifyFollowUp,
    })
    .from(callCenterAgents)
    .where(
      and(
        eq(callCenterAgents.id, assignedAgentId),
        eq(callCenterAgents.storeId, storeId),
        eq(callCenterAgents.enabled, true)
      )
    )
    .limit(1);
  if (!agent || !isAgentSubscribedToEvent(agent, event)) {
    return { sent: 0, skipped: 0 };
  }
  const connection = await getGoogleOAuthConnection(storeId);
  if (!connection?.refreshToken || !connection.email) {
    console.warn(
      "[Call Center] Gmail notifications skipped: Google OAuth is not connected."
    );
    return { sent: 0, skipped: 0 };
  }
  const { subject, body } = buildCallCenterEmail(event, order);
  try {
    await sendGmailMessage(
      connection.refreshToken,
      connection.email,
      agent.email,
      subject,
      body
    );
    return { sent: 1, skipped: 0 };
  } catch (error) {
    console.warn("[Call Center] Gmail delivery failed:", error);
    return { sent: 0, skipped: 1 };
  }
}
