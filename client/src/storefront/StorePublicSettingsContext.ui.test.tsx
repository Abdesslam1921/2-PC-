// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  StorePublicSettingsProvider,
  readBootStorePublicPayload,
  useStorePublicSettings,
} from "./StorePublicSettingsContext";

const queryOptions: Array<Record<string, unknown>> = [];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    storefront: {
      publicSettings: {
        useQuery: (_input: unknown, options: Record<string, unknown>) => {
          queryOptions.push(options);
          return {
            data: {
              storeName: "من الاستعلام",
              contact: { phone: "0660000000", email: "", address: "", rc: "", nif: "" },
              legal: { privacy: "", terms: "", returns: "" },
            },
          };
        },
      },
    },
  },
}));

function Probe() {
  const value = useStorePublicSettings();
  return (
    <div>
      <span data-testid="name">{value.storeName}</span>
      <span data-testid="phone">{value.contact.phone}</span>
      <span data-testid="terms">{value.legal.terms}</span>
    </div>
  );
}

function setBoot(payload: unknown) {
  document.body.innerHTML = "";
  const script = document.createElement("script");
  script.id = "sf-store-public";
  script.type = "application/json";
  script.textContent = JSON.stringify(payload);
  document.body.appendChild(script);
}

describe("StorePublicSettingsProvider", () => {
  afterEach(() => {
    cleanup();
    queryOptions.length = 0;
    document.body.innerHTML = "";
  });

  it("reads the server boot payload without fetching publicSettings", () => {
    const boot = {
      storeName: "متجر مضمّن",
      contact: { phone: "0551234567", email: "", address: "", rc: "", nif: "" },
      legal: { privacy: "", terms: "شروط مضمّنة", returns: "" },
    };
    setBoot(boot);
    expect(readBootStorePublicPayload()).toMatchObject(boot);
    render(
      <StorePublicSettingsProvider>
        <Probe />
      </StorePublicSettingsProvider>
    );
    expect(screen.getByTestId("name").textContent).toBe("متجر مضمّن");
    expect(screen.getByTestId("phone").textContent).toBe("0551234567");
    expect(screen.getByTestId("terms").textContent).toBe("شروط مضمّنة");
    expect(queryOptions[0]).toMatchObject({ enabled: false });
  });

  it("falls back to the publicSettings query when no boot script exists", () => {
    document.body.innerHTML = "";
    render(
      <StorePublicSettingsProvider>
        <Probe />
      </StorePublicSettingsProvider>
    );
    expect(queryOptions[0]).toMatchObject({ enabled: true });
    expect(screen.getByTestId("name").textContent).toBe("من الاستعلام");
    expect(screen.getByTestId("phone").textContent).toBe("0660000000");
  });

  it("rejects malformed boot payloads and uses an empty context outside a provider", () => {
    setBoot({ storeName: "x" });
    expect(readBootStorePublicPayload()?.storeName).toBe("x");
    document.body.innerHTML = "";
    const bad = document.createElement("script");
    bad.id = "sf-store-public";
    bad.type = "application/json";
    bad.textContent = "{broken";
    document.body.appendChild(bad);
    expect(readBootStorePublicPayload()).toBeNull();
    cleanup();
    render(<Probe />);
    expect(screen.getByTestId("name").textContent).toBe("");
  });
});
