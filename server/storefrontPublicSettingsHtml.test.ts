import { describe, expect, it } from "vitest";
import {
  STORE_PUBLIC_SCRIPT_ID,
  applyStorePublicSettingsToHtml,
  buildStorePublicPayload,
  injectStorePublicSettingsHtml,
} from "./storefrontPublicSettingsHtml";

const html =
  '<!doctype html><html><head></head><body><div id="root"></div></body></html>';

const storeA = {
  id: 1,
  name: "متجر أ",
  aiStyleConfig: JSON.stringify({ primaryColor: "#111111" }),
  storePublicSettings: JSON.stringify({
    contact: {
      phone: "0550000001",
      email: "a@example.com",
      address: "عنوان أ",
      rc: "RC-A",
      nif: "NIF-A",
    },
    legal: {
      privacy: "خصوصية أ </script><script>alert(1)</script>",
      terms: "شروط أ",
      returns: "إرجاع أ",
    },
  }),
};

const storeB = {
  id: 2,
  name: "متجر ب",
  aiStyleConfig: null,
  storePublicSettings: JSON.stringify({
    contact: {
      phone: "0550000002",
      email: "",
      address: "",
      rc: "",
      nif: "",
    },
    legal: { privacy: "خصوصية ب", terms: "", returns: "" },
  }),
};

const req = (path: string, method = "GET") =>
  ({ method, url: path, originalUrl: path }) as any;

function extractPayload(output: string) {
  const match = output.match(
    new RegExp(
      `<script[^>]*id="${STORE_PUBLIC_SCRIPT_ID}"[^>]*>([\\s\\S]*?)<\\/script>`
    )
  );
  if (!match) throw new Error("public settings payload missing");
  return JSON.parse(match[1]);
}

describe("storefront public settings HTML injection", () => {
  it("injects one escaped store payload before </body>", () => {
    const out = applyStorePublicSettingsToHtml(
      req("/store/privacy"),
      html,
      storeA
    );
    expect(out).toContain(`id="${STORE_PUBLIC_SCRIPT_ID}"`);
    expect(out).not.toContain("<script>alert(1)");
    expect(out.indexOf(STORE_PUBLIC_SCRIPT_ID)).toBeLessThan(
      out.indexOf("</body>")
    );
    expect(out.match(/id="sf-store-public"/g)).toHaveLength(1);
    const payload = extractPayload(out);
    expect(payload.storeName).toBe("متجر أ");
    expect(payload.contact.rc).toBe("RC-A");
    expect(payload.legal.privacy).toContain("</script><script>alert(1)</script>");
    expect(out).not.toContain("#111111");
  });

  it("is tenant-scoped to the passed store and idempotent", () => {
    const a = applyStorePublicSettingsToHtml(req("/"), html, storeA);
    const b = applyStorePublicSettingsToHtml(req("/"), html, storeB);
    expect(extractPayload(a).contact.phone).toBe("0550000001");
    expect(extractPayload(b).contact.phone).toBe("0550000002");
    expect(extractPayload(b).contact.rc).toBe("");
    expect(extractPayload(a).contact.rc).toBe("RC-A");
    const again = injectStorePublicSettingsHtml(
      a,
      buildStorePublicPayload(storeA)
    );
    expect(again.match(/id="sf-store-public"/g)).toHaveLength(1);
  });

  it("reads legacy aiStyleConfig rows when the dedicated column is null", () => {
    const legacyStore = {
      id: 3,
      name: "متجر قديم",
      storePublicSettings: null,
      aiStyleConfig: JSON.stringify({
        storePublicSettings: {
          contact: {
            phone: "0550000003",
            email: "",
            address: "",
            rc: "RC-3",
            nif: "",
          },
          legal: { privacy: "قديم", terms: "", returns: "" },
        },
      }),
    };
    const out = buildStorePublicPayload(legacyStore);
    expect(out.contact.phone).toBe("0550000003");
    expect(out.contact.rc).toBe("RC-3");
    expect(out.legal.privacy).toBe("قديم");
  });

  it("only injects on storefront paths, GET/HEAD, and with a resolved store", () => {
    expect(
      applyStorePublicSettingsToHtml(req("/dashboard"), html, storeA)
    ).toBe(html);
    expect(applyStorePublicSettingsToHtml(req("/p/5"), html, storeA)).toContain(
      STORE_PUBLIC_SCRIPT_ID
    );
    expect(
      applyStorePublicSettingsToHtml(
        req("/store/privacy", "POST"),
        html,
        storeA
      )
    ).toBe(html);
    expect(applyStorePublicSettingsToHtml(req("/"), html, null)).toBe(html);
    expect(
      applyStorePublicSettingsToHtml(
        req("/store/editor"),
        html,
        storeA
      )
    ).toBe(html);
  });
});
