import { describe, expect, it } from "vitest";
import {
  readStorePublicSettings,
  readStorePublicSettingsFromStore,
  serializeStorePublicSettings,
} from "./storePublicSettings";

describe("store public settings dedicated column", () => {
  it("returns empty defaults for null/corrupt/missing JSON", () => {
    expect(readStorePublicSettings(null).legal.privacy).toBe("");
    expect(readStorePublicSettings("not-json").contact.phone).toBe("");
    expect(readStorePublicSettings('{"other":1}').legal.terms).toBe("");
  });

  it("prefers the dedicated column and falls back to legacy aiStyleConfig", () => {
    const legacy = JSON.stringify({
      primaryColor: "#123456",
      storePublicSettings: {
        contact: {
          phone: "0550000001",
          email: "",
          address: "",
          rc: "RC-LEGACY",
          nif: "",
        },
        legal: { privacy: "قديم", terms: "", returns: "" },
      },
    });
    const dedicated = JSON.stringify({
      contact: {
        phone: "0550000002",
        email: "new@example.com",
        address: "الجزائر",
        rc: "RC-NEW",
        nif: "NIF-NEW",
      },
      legal: { privacy: "جديد", terms: "شروط", returns: "" },
    });
    expect(readStorePublicSettings(null, legacy).contact.rc).toBe("RC-LEGACY");
    expect(readStorePublicSettings(dedicated, legacy).contact.rc).toBe(
      "RC-NEW"
    );
    expect(
      readStorePublicSettingsFromStore({
        storePublicSettings: dedicated,
        aiStyleConfig: legacy,
      }).legal.privacy
    ).toBe("جديد");
    expect(
      readStorePublicSettingsFromStore({
        storePublicSettings: null,
        aiStyleConfig: legacy,
      }).contact.phone
    ).toBe("0550000001");
    expect(readStorePublicSettingsFromStore(null).legal.privacy).toBe("");
  });

  it("serializes normalized settings without leaking legacy aiStyleConfig keys", () => {
    const next = serializeStorePublicSettings({
      contact: {
        phone: "  0550000000  ",
        email: "owner@example.com",
        address: "الجزائر",
        rc: "RC-1",
        nif: "NIF-1",
      },
      legal: {
        privacy: "خصوصية </script>",
        terms: "شروط",
        returns: "",
      },
    });
    expect(next).not.toContain("primaryColor");
    const parsed = JSON.parse(next);
    expect(parsed.contact.phone).toBe("0550000000");
    const read = readStorePublicSettings(next);
    expect(read.contact.rc).toBe("RC-1");
    expect(read.legal.privacy).toContain("</script>");
    expect(read.legal.returns).toBe("");
  });

  it("normalises trims, caps lengths and ignores non-string values", () => {
    const raw = JSON.stringify({
      contact: {
        phone: "  0550  ",
        email: 123,
        address: "x".repeat(500),
        rc: " RC ",
      },
      legal: { privacy: "  خط  \r\nثاني  ", terms: null, returns: 5 },
    });
    const settings = readStorePublicSettings(raw);
    expect(settings.contact.phone).toBe("0550");
    expect(settings.contact.email).toBe("");
    expect(settings.contact.address).toHaveLength(400);
    expect(settings.contact.rc).toBe("RC");
    expect(settings.legal.privacy).toBe("خط  \nثاني");
    expect(settings.legal.terms).toBe("");
    expect(settings.legal.returns).toBe("");
  });
});
