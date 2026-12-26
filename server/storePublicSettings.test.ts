import { describe, expect, it } from "vitest";
import {
  readStorePublicSettings,
  writeStorePublicSettings,
} from "./storePublicSettings";

describe("store public settings JSON (no migration)", () => {
  it("returns empty defaults for null/corrupt/missing JSON", () => {
    expect(readStorePublicSettings(null).legal.privacy).toBe("");
    expect(readStorePublicSettings("not-json").contact.phone).toBe("");
    expect(readStorePublicSettings('{"other":1}').legal.terms).toBe("");
  });

  it("preserves unrelated aiStyleConfig keys while writing settings", () => {
    const existing = JSON.stringify({
      primaryColor: "#123456",
      nested: { keep: true },
    });
    const next = writeStorePublicSettings(existing, {
      contact: {
        phone: "0550000000",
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
    const parsed = JSON.parse(next);
    expect(parsed.primaryColor).toBe("#123456");
    expect(parsed.nested).toEqual({ keep: true });
    const read = readStorePublicSettings(next);
    expect(read.contact.rc).toBe("RC-1");
    expect(read.legal.privacy).toContain("</script>");
    expect(read.legal.returns).toBe("");
  });

  it("normalises trims, caps lengths and ignores non-string values", () => {
    const raw = JSON.stringify({
      storePublicSettings: {
        contact: {
          phone: "  0550  ",
          email: 123,
          address: "x".repeat(500),
          rc: " RC ",
        },
        legal: { privacy: "  خط  \r\nثاني  ", terms: null, returns: 5 },
      },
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
