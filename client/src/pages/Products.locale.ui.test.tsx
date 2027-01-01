/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageContext";
import Products from "./Products";

vi.mock("wouter", () => ({
  useLocation: () => ["/products", vi.fn()],
  useSearch: () => "",
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true, loading: false }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      products: { list: { invalidate: vi.fn() } },
    }),
    products: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: [
            {
              id: 1,
              title: "Sac cuir",
              createdAt: new Date("2026-08-25T10:00:00Z"),
              productKind: "physical",
              status: "active",
              price: "4500.00",
              images: [],
              variants: [],
            },
          ],
        }),
      },
      duplicate: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      delete: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

function setViewport(width: number) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      const max = /max-width:\s*(\d+)px/.exec(query);
      let matches = true;
      if (min) matches = matches && width >= Number(min[1]);
      if (max) matches = matches && width <= Number(max[1]);
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

describe("Products page locales", () => {
  beforeEach(() => {
    setViewport(1440);
  });
  afterEach(() => cleanup());

  it("renders English with ltr direction", () => {
    localStorage.setItem("ordream:locale", "en");
    render(
      <LanguageProvider>
        <Products />
      </LanguageProvider>
    );
    expect(screen.getByText("All products")).toBeTruthy();
    expect(screen.getByText("Published")).toBeTruthy();
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("renders French with ltr direction", () => {
    localStorage.setItem("ordream:locale", "fr");
    render(
      <LanguageProvider>
        <Products />
      </LanguageProvider>
    );
    expect(screen.getByText("Tous les produits")).toBeTruthy();
    expect(screen.getByText("Publié")).toBeTruthy();
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("renders Arabic with rtl direction", () => {
    localStorage.setItem("ordream:locale", "ar");
    render(
      <LanguageProvider>
        <Products />
      </LanguageProvider>
    );
    expect(screen.getByText("المنتجات العامة")).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
  });
});
