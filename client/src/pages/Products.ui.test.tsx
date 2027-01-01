/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Products from "./Products";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  duplicateMutate: vi.fn(),
  deleteMutate: vi.fn(),
  invalidate: vi.fn(),
  open: vi.fn(),
}));

vi.stubGlobal("open", mocks.open);

vi.mock("wouter", () => ({
  useLocation: () => ["/products", mocks.setLocation],
  useSearch: () => "",
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true, loading: false }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ products: { list: { invalidate: mocks.invalidate } } }),
    products: {
      list: {
        useQuery: () => ({
          isLoading: false,
          data: [
            {
              id: 14,
              title: "حقيبة مستقلة",
              createdAt: new Date("2026-08-25T10:00:00Z"),
              productType: "إكسسوارات",
              status: "active",
              price: "4500.00",
              inventory: 9,
              trackInventory: true,
              images: [{ id: 1, url: "/manus-storage/products/bag.jpg" }],
              variants: [{ id: 1 }],
            },
          ],
        }),
      },
      duplicate: {
        useMutation: (options: any) => ({
          mutate: (input: { id: number }) => {
            mocks.duplicateMutate(input);
            options.onSuccess?.({ id: 15, title: "حقيبة مستقلة — نسخة" });
          },
          isPending: false,
        }),
      },
      delete: {
        useMutation: (options: any) => ({
          mutate: (input: { id: number }) => {
            mocks.deleteMutate(input);
            options.onSuccess?.({ success: true });
          },
          isPending: false,
        }),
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

async function expectOperationalActions() {
  const user = userEvent.setup();

  await user.click(
    screen.getByRole("button", { name: "فتح صفحة هبوط حقيبة مستقلة" })
  );
  expect(mocks.open).toHaveBeenCalledWith(
    "/p/14",
    "_blank",
    "noopener,noreferrer"
  );

  await user.click(screen.getByRole("button", { name: "تعديل حقيبة مستقلة" }));
  expect(mocks.setLocation).toHaveBeenCalledWith("/products/14/edit");

  await user.click(
    screen.getByRole("button", { name: "تكرار حقيبة مستقلة" })
  );
  expect(mocks.duplicateMutate).toHaveBeenCalledWith({ id: 14 });
  expect(mocks.invalidate).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole("button", { name: "حذف حقيبة مستقلة" }));
  expect(screen.getByRole("heading", { name: "حذف المنتج؟" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "حذف المنتج" }));
  expect(mocks.deleteMutate).toHaveBeenCalledWith({ id: 14 });
  expect(mocks.invalidate).toHaveBeenCalledTimes(2);
}

function expectSharedFields() {
  expect(
    screen.getAllByRole("button", { name: "حقيبة مستقلة" }).length
  ).toBeGreaterThan(0);
  expect(screen.getByText("4.500 دج")).toBeTruthy();
  expect(screen.getByText("منشور")).toBeTruthy();
  expect(screen.getByLabelText("اختيار حقيبة مستقلة")).toBeTruthy();
  expect(screen.getByLabelText("اختيار كل المنتجات")).toBeTruthy();
}

describe("Products independent catalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("ordream:locale", "ar");
    setViewport(1440);
  });
  afterEach(() => cleanup());

  it("desktop renders only the full table and runs every row action", async () => {
    render(<LanguageProvider><Products /></LanguageProvider>);

    expect(screen.getByTestId("products-table")).toBeTruthy();
    expect(screen.queryByTestId("products-cards")).toBeNull();
    expect(screen.getByText("تم الإنشاء")).toBeTruthy();
    expect(screen.getByText("الطلبات")).toBeTruthy();
    expectSharedFields();
    expect(screen.getByText(/2026/)).toBeTruthy();
    await expectOperationalActions();
  });

  it("tablet renders only the compact table with all fields and actions", async () => {
    setViewport(768);
    render(<LanguageProvider><Products /></LanguageProvider>);

    expect(screen.getByTestId("products-table")).toBeTruthy();
    expect(screen.queryByTestId("products-cards")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "تم الإنشاء" })).toBeNull();
    expect(screen.getByText(/0 طلبات/)).toBeTruthy();
    expectSharedFields();
    await expectOperationalActions();
  });

  it("mobile renders only cards with 44px touch actions and runs them", async () => {
    setViewport(390);
    render(<LanguageProvider><Products /></LanguageProvider>);

    expect(screen.getByTestId("products-cards")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByTestId("products-table")).toBeNull();
    expect(screen.getByText("تم الإنشاء")).toBeTruthy();
    expect(screen.getByText("الطلبات")).toBeTruthy();
    expect(screen.getByText("السعر")).toBeTruthy();
    expectSharedFields();

    for (const name of [
      "فتح صفحة هبوط حقيبة مستقلة",
      "تعديل حقيبة مستقلة",
      "تكرار حقيبة مستقلة",
      "حذف حقيبة مستقلة",
    ]) {
      const button = screen.getByRole("button", { name });
      expect(button.className).toContain("min-h-11");
      expect(button.className).toContain("min-w-11");
    }

    const user = userEvent.setup();
    await user.click(
      screen.getAllByRole("button", { name: "حقيبة مستقلة" })[0]
    );
    expect(mocks.setLocation).toHaveBeenCalledWith("/products/14/edit");

    await expectOperationalActions();
  });
});
