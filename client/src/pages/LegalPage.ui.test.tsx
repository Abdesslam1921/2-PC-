// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LegalPage from "./LegalPage";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    storefront: {
      publicConfig: {
        useQuery: () => ({ data: null, isLoading: false }),
      },
      publicSettings: {
        useQuery: () => ({ data: null, isLoading: false }),
      },
    },
  },
}));

function setStorePublic(payload: unknown) {
  document.body.innerHTML = "";
  const script = document.createElement("script");
  script.id = "sf-store-public";
  script.type = "application/json";
  script.textContent = JSON.stringify(payload);
  document.body.appendChild(script);
}

describe("LegalPage", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    document.title = "";
    setStorePublic({ storeName: "", contact: {}, legal: {} });
  });
  afterEach(() => cleanup());

  it("renders editable legal content, contact info and optional RC/NIF only when filled", () => {
    setStorePublic({
      storeName: "متجر النور",
      contact: {
        phone: "0550111222",
        email: "contact@nour.example",
        address: "وهران",
        rc: "RC-55",
        nif: "",
      },
      legal: {
        privacy: "نص الخصوصية المخصص",
        terms: "",
        returns: "",
      },
    });
    const { container } = render(<LegalPage page="privacy" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "سياسة الخصوصية" })
    ).toBeTruthy();
    expect(screen.getByText("نص الخصوصية المخصص")).toBeTruthy();
    expect(screen.getByText("0550111222")).toBeTruthy();
    expect(screen.getByText("contact@nour.example")).toBeTruthy();
    expect(screen.getByText("وهران")).toBeTruthy();
    expect(screen.getByText("RC-55")).toBeTruthy();
    expect(screen.queryByText(/NIF/)).toBeNull();
    expect(
      container.querySelector('a[href="/store/privacy"]')
    ).toBeTruthy();
    expect(container.querySelector('a[href="/store/terms"]')).toBeTruthy();
    expect(container.querySelector('a[href="/store/returns"]')).toBeTruthy();
    expect(document.title).toBe("سياسة الخصوصية | متجر النور");
  });

  it("uses default legal text and hides the contact section when empty", () => {
    setStorePublic({
      storeName: "متجر النور",
      contact: { phone: "", email: "", address: "", rc: "", nif: "" },
      legal: { privacy: "", terms: "", returns: "" },
    });
    const { container } = render(<LegalPage page="returns" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "سياسة الإرجاع" })
    ).toBeTruthy();
    expect(container.textContent).toContain("متجر النور");
    expect(container.textContent).toContain("7 أيام");
    expect(screen.queryByRole("heading", { name: "معلومات الاتصال" })).toBeNull();
    expect(screen.queryByText("الهاتف:")).toBeNull();
  });
});
