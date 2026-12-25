/* @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorefrontThemeRoot } from "./StorefrontThemeRoot";

const mocks = vi.hoisted(() => ({
  publicConfig: null as null | {
    templateKey: string;
    config: { theme?: Record<string, unknown> };
  },
  loading: false,
  queryOptions: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    storefront: {
      publicConfig: {
        useQuery: (_input: unknown, options: Record<string, unknown>) => {
          mocks.queryOptions.push(options);
          return {
            data: mocks.loading ? undefined : mocks.publicConfig,
            isLoading: mocks.loading,
          };
        },
      },
    },
  },
}));

describe("StorefrontThemeRoot", () => {
  beforeEach(() => {
    mocks.publicConfig = null;
    mocks.loading = false;
    mocks.queryOptions = [];
    document.head.innerHTML = "";
  });
  afterEach(() => {
    cleanup();
    document.head.innerHTML = "";
  });

  it("renders a scoped inner root with resolved tokens for a published storefront", () => {
    mocks.publicConfig = {
      templateKey: "modern",
      config: { theme: { colors: { "--sf-color-primary": "#C81E1E" } } },
    };
    const { container } = render(
      <StorefrontThemeRoot>
        <h1>منتج</h1>
      </StorefrontThemeRoot>
    );
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#C81E1E");
    expect(root.style.getPropertyValue("--sf-color-primary-hover")).toBe("#A01818");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe("#FFFFFF");
    expect(root.style.getPropertyValue("--sf-font-heading")).toContain("Rubik");
    expect(screen.getByText("منتج")).toBeTruthy();
  });

  it("renders the scoped inner root with Modern fallback tokens when no published storefront exists", () => {
    mocks.publicConfig = null;
    const { container } = render(
      <StorefrontThemeRoot>
        <h1>منتج</h1>
      </StorefrontThemeRoot>
    );
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("#0F766E");
    expect(root.style.getPropertyValue("--sf-color-primary-foreground")).toBe(
      "#FFFFFF"
    );
    expect(screen.getByText("منتج")).toBeTruthy();
  });

  it("applies the server theme hint before the query resolves", () => {
    mocks.loading = true;
    mocks.publicConfig = null;
    document.head.innerHTML = '<meta name="sf-theme-active" content="1">';
    const { container } = render(
      <StorefrontThemeRoot>
        <h1>منتج</h1>
      </StorefrontThemeRoot>
    );
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root).toBeTruthy();
    expect(root.getAttribute("data-sf-skin")).toBe("inner");
  });

  it("skips the publicConfig query when the server theme is already injected", () => {
    mocks.loading = true;
    document.head.innerHTML =
      '<meta name="sf-theme-active" content="1"><style id="sf-theme-tokens">[data-sf-root]{--sf-color-primary:#C81E1E}</style>';
    const { container } = render(
      <StorefrontThemeRoot>
        <h1>منتج</h1>
      </StorefrontThemeRoot>
    );
    expect(mocks.queryOptions[0]).toMatchObject({ enabled: false });
    const root = container.querySelector("[data-sf-root]") as HTMLElement;
    expect(root.style.getPropertyValue("--sf-color-primary")).toBe("");
  });

  it("keeps the publicConfig query enabled without the server theme hint", () => {
    render(
      <StorefrontThemeRoot>
        <h1>منتج</h1>
      </StorefrontThemeRoot>
    );
    expect(mocks.queryOptions[0]).toMatchObject({ enabled: true });
  });
});
