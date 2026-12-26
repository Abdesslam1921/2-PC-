import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { trpc } from "@/lib/trpc";
import {
  EMPTY_STORE_PUBLIC_PAYLOAD,
  normalizeStorePublicPayload,
  type StorePublicPayload,
} from "@shared/storefront/storePublicSettings";

export const STORE_PUBLIC_SCRIPT_ID = "sf-store-public";

export function readBootStorePublicPayload(): StorePublicPayload | null {
  if (typeof document === "undefined") return null;
  const element = document.getElementById(STORE_PUBLIC_SCRIPT_ID);
  if (!element || element.getAttribute("type") !== "application/json") {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(element.textContent ?? "");
    if (!parsed || typeof parsed !== "object") return null;
    return normalizeStorePublicPayload(parsed);
  } catch {
    return null;
  }
}

const StorePublicSettingsContext = createContext<StorePublicPayload>(
  EMPTY_STORE_PUBLIC_PAYLOAD
);

export function StorePublicSettingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const boot = useMemo(() => readBootStorePublicPayload(), []);
  const query = trpc.storefront?.publicSettings?.useQuery?.(undefined, {
    enabled: !boot,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const value = useMemo<StorePublicPayload>(() => {
    if (boot) return boot;
    if (query?.data) {
      return normalizeStorePublicPayload(query.data, "المتجر");
    }
    return EMPTY_STORE_PUBLIC_PAYLOAD;
  }, [boot, query?.data]);
  return (
    <StorePublicSettingsContext.Provider value={value}>
      {children}
    </StorePublicSettingsContext.Provider>
  );
}

export function useStorePublicSettings(): StorePublicPayload {
  return useContext(StorePublicSettingsContext);
}
