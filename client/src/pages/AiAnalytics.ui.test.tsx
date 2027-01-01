/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AiAnalytics from "./AiAnalytics";

const wilayaRows = [
  {
    wilaya: "الجزائر",
    wilayaCode: "16",
    totalOrders: 12,
    conversionRate: 50,
    confirmationRate: 67,
    deliveryTime: 2.5,
    refusalRate: 8,
    averageOrderValue: 250,
    cac: 20,
    profitPerDeliveredOrder: 100,
  },
  {
    wilaya: "وهران",
    wilayaCode: "31",
    totalOrders: 4,
    conversionRate: 25,
    confirmationRate: 50,
    deliveryTime: 3.2,
    refusalRate: 17,
    averageOrderValue: 180,
    cac: 22,
    profitPerDeliveredOrder: -100,
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    sharkCod: {
      productAnalytics: {
        useQuery: () => ({ data: [], isLoading: false }),
      },
      wilayaConversionIntelligence: {
        useQuery: () => ({
          data: wilayaRows,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      generateProductRecommendations: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      generateWilayaRecommendations: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      generateCroAudit: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      autoFixCroIssues: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

vi.mock("@/components/PageIntro", () => ({
  PageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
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

function expectMetricsEverywhere() {
  expect(screen.getAllByText("الجزائر").length).toBeGreaterThan(0);
  expect(screen.getAllByText("وهران").length).toBeGreaterThan(0);
  expect(screen.getAllByText(/50%/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/2,5 يوم/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/250 دج/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/100 دج/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/17%/).length).toBeGreaterThan(0);
}

beforeEach(() => {
  localStorage.setItem("ordream:locale", "ar");
  setViewport(1440);
});
afterEach(() => cleanup());

describe("AiAnalytics wilaya table", () => {
  it("desktop renders the full 9-column table", () => {
    render(<LanguageProvider><AiAnalytics /></LanguageProvider>);
    expect(screen.getByTestId("wilaya-table")).toBeTruthy();
    expect(screen.queryByTestId("wilaya-cards")).toBeNull();
    expect(screen.getAllByRole("columnheader").length).toBe(9);
    expectMetricsEverywhere();
  });

  it("tablet renders the compact table with grouped metrics", () => {
    setViewport(768);
    render(<LanguageProvider><AiAnalytics /></LanguageProvider>);
    expect(screen.getByTestId("wilaya-table")).toBeTruthy();
    expect(screen.queryByTestId("wilaya-cards")).toBeNull();
    expect(screen.getAllByRole("columnheader").map(h => h.textContent)).toEqual([
      "الولاية",
      "المعدلات",
      "القيم",
      "إجمالي الطلبات",
    ]);
    expectMetricsEverywhere();
  });

  it("mobile renders only cards containing every metric", () => {
    setViewport(390);
    render(<LanguageProvider><AiAnalytics /></LanguageProvider>);
    expect(screen.getByTestId("wilaya-cards")).toBeTruthy();
    expect(screen.queryByTestId("wilaya-table")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByTestId("wilaya-card").length).toBe(2);
    expectMetricsEverywhere();
  });
});
