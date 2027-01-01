export type Translate = (
  key: string,
  vars?: Record<string, string | number>
) => string;

export const ORDER_STATUS_KEYS: Record<string, string> = {
  new: "cc.orderStatus.new",
  review: "cc.orderStatus.review",
  confirmed: "cc.orderStatus.confirmed",
  processing: "cc.orderStatus.processing",
  at_carrier: "cc.orderStatus.at_carrier",
  shipped: "cc.orderStatus.shipped",
  delivered: "cc.orderStatus.delivered",
  returned: "cc.orderStatus.returned",
  cancelled: "cc.orderStatus.cancelled",
  customer_unresponsive: "cc.orderStatus.customer_unresponsive",
  phone_cancelled: "cc.orderStatus.phone_cancelled",
  fake: "cc.orderStatus.fake",
};

export const CARRIER_STATUS_KEYS: Record<string, string> = {
  order_information_received_by_carrier:
    "cc.carrier.order_information_received_by_carrier",
  picked: "cc.carrier.picked",
  accepted_by_carrier: "cc.carrier.accepted_by_carrier",
  dispatched_to_driver: "cc.carrier.dispatched_to_driver",
  attempt_delivery: "cc.carrier.attempt_delivery",
  return_asked: "cc.carrier.return_asked",
  return_in_transit: "cc.carrier.return_in_transit",
  return_received: "cc.carrier.return_received",
  livred: "cc.carrier.livred",
  encassed: "cc.carrier.encassed",
  payed: "cc.carrier.payed",
  cancelled: "cc.carrier.cancelled",
  failed: "cc.carrier.failed",
  delivered: "cc.carrier.livred",
  returned: "cc.carrier.returned",
  in_transit: "cc.carrier.dispatched_to_driver",
  processing: "cc.carrier.processing",
  pending: "cc.carrier.pending",
};

export const FINAL_STATUSES = new Set([
  "delivered",
  "returned",
  "cancelled",
  "customer_unresponsive",
  "phone_cancelled",
  "fake",
]);

export function orderStatusLabel(t: Translate, status: string) {
  const key = ORDER_STATUS_KEYS[status];
  return key ? t(key) : status;
}

export function carrierLabel(
  t: Translate,
  status: string | null | undefined
) {
  if (!status) return t("cc.carrier.waiting");
  const key = CARRIER_STATUS_KEYS[status.toLowerCase()];
  return key ? t(key) : status;
}

export function quickStatusLabel(t: Translate, status: string) {
  if (status === "confirmed") return t("cc.quick.confirm");
  if (status === "cancelled") return t("cc.quick.cancel");
  if (status === "customer_unresponsive") return t("cc.quick.noAnswer");
  return orderStatusLabel(t, status);
}

export function orderStatusOptions(t: Translate) {
  return Object.entries(ORDER_STATUS_KEYS).map(([value, key]) => ({
    value,
    label: t(key),
  }));
}

export function editableAgentStatuses(t: Translate) {
  return [
    { value: "review", label: t("cc.orderStatus.review") },
    { value: "confirmed", label: t("cc.orderStatus.confirmed") },
    { value: "processing", label: t("cc.orderStatus.processing") },
    { value: "at_carrier", label: t("cc.orderStatus.at_carrier") },
    { value: "shipped", label: t("cc.orderStatus.shipped") },
    { value: "returned", label: t("cc.orderStatus.returned") },
    { value: "cancelled", label: t("cc.orderStatus.cancelled") },
    {
      value: "customer_unresponsive",
      label: t("cc.orderStatus.customer_unresponsive"),
    },
    {
      value: "phone_cancelled",
      label: t("cc.orderStatus.phone_cancelled"),
    },
    { value: "fake", label: t("cc.orderStatus.fake") },
  ] as const;
}
