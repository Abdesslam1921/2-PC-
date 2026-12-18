import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  getSecretEnvelopeVersion,
} from "./secureSecrets";

const JWT = "jwt-secret-for-tests-".padEnd(48, "j");
const ENC = "enc-secret-for-tests-".padEnd(48, "e");
const ENC_OTHER = "other-enc-secret-test-".padEnd(48, "o");

const originalJwt = process.env.JWT_SECRET;
const originalEnc = process.env.SECRETS_ENCRYPTION_KEY;

function legacyEncrypt(value: string, jwtSecret: string, prefix = ""): string {
  const key = crypto.createHash("sha256").update(jwtSecret, "utf8").digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return `${prefix}${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

beforeEach(() => {
  process.env.JWT_SECRET = JWT;
  process.env.SECRETS_ENCRYPTION_KEY = ENC;
});

afterEach(() => {
  if (originalJwt === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwt;
  if (originalEnc === undefined) delete process.env.SECRETS_ENCRYPTION_KEY;
  else process.env.SECRETS_ENCRYPTION_KEY = originalEnc;
});

describe("secureSecrets — versioned AES-256-GCM envelopes", () => {
  it("always writes v2 and round-trips plaintext (including Arabic)", () => {
    const plaintext = "توكن-سري-123 — secret value";
    const payload = encryptSecret(plaintext);
    expect(payload.startsWith("v2:")).toBe(true);
    expect(getSecretEnvelopeVersion(payload)).toBe(2);
    expect(decryptSecret(payload)).toBe(plaintext);
    expect(payload).not.toContain(plaintext);
  });

  it("uses a fresh IV so identical plaintexts produce different ciphertexts", () => {
    const a = encryptSecret("same-secret");
    const b = encryptSecret("same-secret");
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe("same-secret");
    expect(decryptSecret(b)).toBe("same-secret");
  });

  it("reads legacy unprefixed v1 (derived from JWT_SECRET)", () => {
    const legacy = legacyEncrypt("legacy-secret", JWT);
    expect(getSecretEnvelopeVersion(legacy)).toBe(1);
    expect(decryptSecret(legacy)).toBe("legacy-secret");
  });

  it("reads prefixed v1 payloads", () => {
    const legacy = legacyEncrypt("legacy-prefixed", JWT, "v1:");
    expect(getSecretEnvelopeVersion(legacy)).toBe(1);
    expect(decryptSecret(legacy)).toBe("legacy-prefixed");
  });

  it("decouples v2 reads from JWT_SECRET", () => {
    const payload = encryptSecret("independent-secret");
    process.env.JWT_SECRET = "rotated-jwt-secret-value-".padEnd(48, "r");
    expect(decryptSecret(payload)).toBe("independent-secret");
  });

  it("refuses v2 payloads with a different encryption key", () => {
    const payload = encryptSecret("bound-to-key");
    process.env.SECRETS_ENCRYPTION_KEY = ENC_OTHER;
    expect(() => decryptSecret(payload)).toThrow(/could not be decrypted/);
  });

  it("rejects tampered ciphertext and tampered auth tag", () => {
    const payload = encryptSecret("tamper-check");
    const body = payload.slice(3);
    const [iv, tag, data] = body.split(".");

    const badTag = (tag[0] === "a" ? "b" : "a") + tag.slice(1);
    expect(() => decryptSecret(`v2:${iv}.${badTag}.${data}`)).toThrow(
      /could not be decrypted/
    );

    const badData = (data[0] === "a" ? "b" : "a") + data.slice(1);
    expect(() => decryptSecret(`v2:${iv}.${tag}.${badData}`)).toThrow(
      /could not be decrypted/
    );
  });

  it("refuses unknown versions, malformed envelopes and missing/short keys", () => {
    expect(() => decryptSecret("v3:aaaa.bbbb.cccc")).toThrow(
      /Unsupported secret key version/
    );
    expect(() => decryptSecret("v2:not-three-parts")).toThrow(/malformed/);
    expect(() => decryptSecret("v3:abc")).toThrow(
      /Unsupported secret key version/
    );

    delete process.env.SECRETS_ENCRYPTION_KEY;
    expect(() => encryptSecret("x")).toThrow(
      /SECRETS_ENCRYPTION_KEY is not configured/
    );

    process.env.SECRETS_ENCRYPTION_KEY = "too-short";
    expect(() => encryptSecret("x")).toThrow(
      /SECRETS_ENCRYPTION_KEY must be at least 32 bytes/
    );
  });
});
