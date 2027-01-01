/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageContext";
import Home from "./Home";

vi.mock("wouter", () => ({
  useLocation: () => ["/dashboard", vi.fn()],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    dashboard: {
      stats: {
        useQuery: () => ({
          isLoading: false,
          data: {
            salesThisMonth: "4200",
            ordersCount: 12,
            customersCount: 5,
            publishedProducts: 3,
            abandonedCount: 2,
            salesByDay: [{ date: "2026-12-01", value: "4200" }],
            recentOrders: [
              { id: 1, customerName: "محمد أمين", orderNumber: "ABD-000012", total: "4200" },
            ],
          },
        }),
      },
    },
    sharkCod: {
      analytics: { useQuery: () => ({ data: null }) },
    },
    stores: {
      active: { useQuery: () => ({ data: { name: "متجر عبدو" } }) },
    },
  },
}));

function renderHome(locale: "ar" | "en" | "fr") {
  localStorage.setItem("ordream:locale", locale);
  return render(
    <LanguageProvider>
      <Home />
    </LanguageProvider>
  );
}

describe("Home overview i18n", () => {
  afterEach(() => cleanup());

  it("renders Arabic with rtl direction", () => {
    renderHome("ar");
    expect(screen.getByText("نظرة عامة على الحساب")).toBeTruthy();
    expect(screen.getByText("مبيعات هذا الشهر")).toBeTruthy();
    expect(screen.getByText("أحدث الطلبات")).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
  });

  it("renders English with ltr direction", () => {
    renderHome("en");
    expect(screen.getByText("Account overview")).toBeTruthy();
    expect(screen.getByText("Sales this month")).toBeTruthy();
    expect(screen.getByText("Latest orders")).toBeTruthy();
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("renders French with ltr direction", () => {
    renderHome("fr");
    expect(screen.getByText("Vue d'ensemble du compte")).toBeTruthy();
    expect(screen.getByText("Ventes de ce mois")).toBeTruthy();
    expect(screen.getByText("Dernières commandes")).toBeTruthy();
    expect(document.documentElement.dir).toBe("ltr");
  });
});
