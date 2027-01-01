import { useCallback, useEffect, useRef, useState } from "react";
import { translateRuntime } from "@/i18n/runtime";

export const CALL_CENTER_OUTBOX_PREFIX = "abdou_cc_outbox_v1:";
export const CALL_CENTER_ACTION_TTL_MS = 15 * 60 * 1000;
export const CALL_CENTER_QUICK_UNDO_MS = 10_000;

export type CallCenterOutboxEntry = {
  actionId: string;
  orderId: number;
  expectedStatus: string;
  expectedUpdatedAt: string;
  targetStatus: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
  nextAttemptAt: number;
};

export type OutboxSendResult =
  | { kind: "success" }
  | { kind: "conflict" }
  | { kind: "expired" }
  | { kind: "session"; message?: string }
  | { kind: "terminal"; message?: string }
  | { kind: "transient"; message?: string };

type OrderSnapshot = {
  id: number;
  fulfillmentStatus: string;
  updatedAt: string | Date;
};

export function outboxStorageKey(agentId: number) {
  return `${CALL_CENTER_OUTBOX_PREFIX}${agentId}`;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function normalizeEntry(value: unknown): CallCenterOutboxEntry | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.actionId !== "string" ||
    !row.actionId ||
    !isPositiveInt(row.orderId) ||
    typeof row.expectedStatus !== "string" ||
    typeof row.targetStatus !== "string" ||
    typeof row.expectedUpdatedAt !== "string" ||
    !row.expectedUpdatedAt ||
    typeof row.createdAt !== "number" ||
    typeof row.expiresAt !== "number" ||
    typeof row.nextAttemptAt !== "number"
  ) {
    return null;
  }
  const attempts = typeof row.attempts === "number" ? row.attempts : 0;
  return {
    actionId: row.actionId,
    orderId: row.orderId,
    expectedStatus: row.expectedStatus,
    targetStatus: row.targetStatus,
    expectedUpdatedAt: row.expectedUpdatedAt,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    attempts: Number.isFinite(attempts) ? attempts : 0,
    nextAttemptAt: row.nextAttemptAt,
  };
}

export function loadOutbox(agentId: number): CallCenterOutboxEntry[] {
  if (typeof localStorage === "undefined") return [];
  const raw = localStorage.getItem(outboxStorageKey(agentId));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeEntry)
      .filter((entry): entry is CallCenterOutboxEntry => entry !== null);
  } catch {
    return [];
  }
}

export function saveOutbox(agentId: number, entries: CallCenterOutboxEntry[]) {
  if (typeof localStorage === "undefined") return;
  const key = outboxStorageKey(agentId);
  if (!entries.length) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(
    key,
    JSON.stringify(entries.map(entry => normalizeEntry(entry)).filter(Boolean))
  );
}

export function createActionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `act-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}

export function createOutboxEntry(
  order: OrderSnapshot,
  targetStatus: string,
  options?: { now?: number; deferMs?: number }
): CallCenterOutboxEntry {
  const now = options?.now ?? Date.now();
  const expectedUpdatedAt =
    order.updatedAt instanceof Date
      ? order.updatedAt.toISOString()
      : String(order.updatedAt);
  return {
    actionId: createActionId(),
    orderId: order.id,
    expectedStatus: order.fulfillmentStatus,
    expectedUpdatedAt,
    targetStatus,
    createdAt: now,
    expiresAt: now + CALL_CENTER_ACTION_TTL_MS,
    attempts: 0,
    nextAttemptAt: now + (options?.deferMs ?? 0),
  };
}

export function retryDelayMs(attempts: number) {
  const steps = [2_000, 4_000, 8_000, 16_000, 30_000, 60_000];
  return steps[Math.min(Math.max(attempts, 0), steps.length - 1)];
}

function extractErrorMessage(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const record = value as { message?: unknown };
  if (typeof record.message === "string" && record.message.trim())
    return record.message.trim().slice(0, 240);
  return undefined;
}

export async function sendOutboxEntry(
  token: string,
  entry: CallCenterOutboxEntry,
  keepalive = false
): Promise<OutboxSendResult> {
  const ageMs = Math.max(0, Date.now() - entry.createdAt);
  if (
    ageMs > CALL_CENTER_ACTION_TTL_MS ||
    Date.now() >= entry.expiresAt
  ) {
    return { kind: "expired" };
  }
  let response: Response | { ok?: boolean; status?: number; json?: () => Promise<unknown> };
  try {
    response = await fetch("/api/trpc/callCenter.updateOrderStatus", {
      method: "POST",
      credentials: "include",
      keepalive,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        json: {
          token,
          orderId: entry.orderId,
          fulfillmentStatus: entry.targetStatus,
          expectedStatus: entry.expectedStatus,
          expectedUpdatedAt: entry.expectedUpdatedAt,
          actionId: entry.actionId,
          ageMs,
        },
      }),
    });
  } catch {
    return { kind: "transient" };
  }
  const status = response.status ?? (response.ok ? 200 : 500);
  if (response.ok) return { kind: "success" };
  if (status === 409) return { kind: "conflict" };
  if (status === 401) {
    return {
      kind: "session",
      message: translateRuntime("common.outbox.sessionExpired"),
    };
  }
  let message: string | undefined;
  try {
    if (typeof response.json === "function") {
      const payload = await response.json();
      message =
        extractErrorMessage((payload as { error?: unknown })?.error) ??
        extractErrorMessage(payload);
    }
  } catch {
    /* ignore non-json error bodies */
  }
  if (status === 408 || status === 429 || status >= 500) {
    return { kind: "transient", message };
  }
  if (status === 400 || status === 403 || status === 404 || status === 410 || status === 422) {
    return { kind: "terminal", message };
  }
  return { kind: "terminal", message };
}

export type CallCenterOutboxCallbacks = {
  onApplied: (entry: CallCenterOutboxEntry) => void;
  onConflict: (entry: CallCenterOutboxEntry) => void;
  onTerminal: (entry: CallCenterOutboxEntry, message?: string) => void;
  onSession: (entry: CallCenterOutboxEntry) => void;
  onExpired: (entry: CallCenterOutboxEntry) => void;
};

export function useCallCenterOutbox(options: {
  agentId: number | null;
  token: string;
} & CallCenterOutboxCallbacks) {
  const [entries, setEntries] = useState<CallCenterOutboxEntry[]>([]);
  const entriesRef = useRef<CallCenterOutboxEntry[]>([]);
  const agentIdRef = useRef<number | null>(options.agentId);
  const tokenRef = useRef(options.token);
  const callbacksRef = useRef<CallCenterOutboxCallbacks>({
    onApplied: options.onApplied,
    onConflict: options.onConflict,
    onTerminal: options.onTerminal,
    onSession: options.onSession,
    onExpired: options.onExpired,
  });
  const mountedRef = useRef(true);
  const inFlightRef = useRef(new Set<string>());
  const timersRef = useRef(new Map<string, number>());
  const dispatchRef = useRef<(actionId: string, keepalive?: boolean) => void>(
    () => {}
  );

  agentIdRef.current = options.agentId;
  tokenRef.current = options.token;
  callbacksRef.current = {
    onApplied: options.onApplied,
    onConflict: options.onConflict,
    onTerminal: options.onTerminal,
    onSession: options.onSession,
    onExpired: options.onExpired,
  };

  const persist = useCallback((next: CallCenterOutboxEntry[]) => {
    entriesRef.current = next;
    if (mountedRef.current) setEntries(next);
    const agentId = agentIdRef.current;
    if (agentId) saveOutbox(agentId, next);
  }, []);

  const clearTimer = useCallback((actionId: string) => {
    const timer = timersRef.current.get(actionId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(actionId);
    }
  }, []);

  const removeAction = useCallback(
    (actionId: string) => {
      clearTimer(actionId);
      persist(
        entriesRef.current.filter(entry => entry.actionId !== actionId)
      );
    },
    [clearTimer, persist]
  );

  const updateAction = useCallback(
    (nextEntry: CallCenterOutboxEntry) => {
      persist(
        entriesRef.current.map(entry =>
          entry.actionId === nextEntry.actionId ? nextEntry : entry
        )
      );
    },
    [persist]
  );

  const scheduleRetry = useCallback(
    (actionId: string, delayMs: number) => {
      clearTimer(actionId);
      const timer = window.setTimeout(() => {
        timersRef.current.delete(actionId);
        dispatchRef.current(actionId);
      }, Math.max(0, delayMs));
      timersRef.current.set(actionId, timer);
    },
    [clearTimer]
  );

  const dispatch = useCallback(
    async (actionId: string, keepalive = false) => {
      const entry = entriesRef.current.find(
        candidate => candidate.actionId === actionId
      );
      if (!entry) return;
      if (inFlightRef.current.has(actionId)) return;
      const now = Date.now();
      if (now >= entry.expiresAt) {
        removeAction(actionId);
        callbacksRef.current.onExpired(entry);
        return;
      }
      if (!tokenRef.current || !agentIdRef.current) {
        callbacksRef.current.onSession(entry);
        return;
      }
      clearTimer(actionId);
      inFlightRef.current.add(actionId);
      let result: OutboxSendResult;
      try {
        result = await sendOutboxEntry(tokenRef.current, entry, keepalive);
      } catch {
        result = { kind: "transient" };
      }
      inFlightRef.current.delete(actionId);
      const current = entriesRef.current.find(
        candidate => candidate.actionId === actionId
      );
      if (!current) return;
      if (result.kind === "success") {
        removeAction(actionId);
        callbacksRef.current.onApplied(current);
        return;
      }
      if (result.kind === "conflict") {
        removeAction(actionId);
        callbacksRef.current.onConflict(current);
        return;
      }
      if (result.kind === "expired") {
        removeAction(actionId);
        callbacksRef.current.onExpired(current);
        return;
      }
      if (result.kind === "session") {
        callbacksRef.current.onSession(current);
        return;
      }
      if (result.kind === "terminal") {
        removeAction(actionId);
        callbacksRef.current.onTerminal(current, result.message);
        return;
      }
      const attempts = current.attempts + 1;
      const delay = retryDelayMs(current.attempts);
      const nextEntry = {
        ...current,
        attempts,
        nextAttemptAt: Date.now() + delay,
      };
      updateAction(nextEntry);
      scheduleRetry(actionId, delay);
    },
    [clearTimer, removeAction, scheduleRetry, updateAction]
  );

  dispatchRef.current = dispatch;

  const enqueueAction = useCallback(
    (
      order: OrderSnapshot,
      targetStatus: string,
      opts?: { deferMs?: number }
    ) => {
      const entry = createOutboxEntry(order, targetStatus, opts);
      const next = [
        ...entriesRef.current.filter(
          candidate => candidate.orderId !== entry.orderId
        ),
        entry,
      ];
      persist(next);
      if (!opts?.deferMs) void dispatchRef.current(entry.actionId);
      return entry;
    },
    [persist]
  );

  const flushAction = useCallback((actionId: string, keepalive = true) => {
    void dispatchRef.current(actionId, keepalive);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timersRef.current.forEach(timer => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const agentId = options.agentId;
    if (!agentId) {
      entriesRef.current = [];
      setEntries([]);
      return;
    }
    const loaded = loadOutbox(agentId);
    entriesRef.current = loaded;
    setEntries(loaded);
    if (!tokenRef.current) return;
    const now = Date.now();
    loaded.forEach(entry => {
      const delay = Math.max(0, entry.nextAttemptAt - now);
      if (delay > 0) scheduleRetry(entry.actionId, delay);
      else void dispatchRef.current(entry.actionId);
    });
  }, [options.agentId, scheduleRetry]);

  useEffect(() => {
    if (!options.token || !options.agentId) return;
    const now = Date.now();
    entriesRef.current.forEach(entry => {
      if (inFlightRef.current.has(entry.actionId)) return;
      if (entry.nextAttemptAt <= now) void dispatchRef.current(entry.actionId);
    });
  }, [options.token, options.agentId]);

  useEffect(() => {
    const flushAll = (keepalive: boolean) => {
      entriesRef.current.forEach(entry => {
        void dispatchRef.current(entry.actionId, keepalive);
      });
    };
    const onOnline = () => {
      entriesRef.current.forEach(entry => {
        clearTimer(entry.actionId);
        void dispatchRef.current(entry.actionId);
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushAll(true);
      else if (document.visibilityState === "visible") {
        const now = Date.now();
        entriesRef.current.forEach(entry => {
          if (entry.nextAttemptAt <= now)
            void dispatchRef.current(entry.actionId);
        });
      }
    };
    const onPageHide = () => flushAll(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [clearTimer]);

  const pendingForOrder = useCallback(
    (orderId: number) =>
      entries.find(entry => entry.orderId === orderId) ?? null,
    [entries]
  );

  return {
    entries,
    enqueueAction,
    removeAction,
    flushAction,
    pendingForOrder,
  };
}
