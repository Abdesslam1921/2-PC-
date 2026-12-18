import crypto from "node:crypto";

/**
 * Versioned AES-256-GCM envelope for merchant secrets at rest.
 *
 * Envelope formats:
 *   v2:<iv>.<authTag>.<ciphertext>   key = SHA-256(SECRETS_ENCRYPTION_KEY)
 *   v1:<iv>.<authTag>.<ciphertext>   key = SHA-256(JWT_SECRET) (legacy)
 *   <iv>.<authTag>.<ciphertext>      legacy unprefixed v1
 *
 * New writes are ALWAYS v2. Reads accept v1 (both prefixed and unprefixed) and
 * v2 so existing rows keep decrypting until they are re-encrypted with
 * scripts/reencrypt-secrets.ts. No database schema change is required.
 */
export const SECRET_ENVELOPE_V2_PREFIX = "v2:";
export const SECRET_ENVELOPE_V1_PREFIX = "v1:";
export const MIN_SECRET_KEY_BYTES = 32;

function byteLength(value: string): number {
  return Buffer.byteLength(value, "utf8");
}

function legacyJwtSecret(): string {
  return process.env.JWT_SECRET ?? "";
}

function encryptionKeyMaterial(): string {
  const raw = (process.env.SECRETS_ENCRYPTION_KEY ?? "").trim();
  if (!raw) {
    throw new Error("SECRETS_ENCRYPTION_KEY is not configured");
  }
  if (byteLength(raw) < MIN_SECRET_KEY_BYTES) {
    throw new Error(`SECRETS_ENCRYPTION_KEY must be at least ${MIN_SECRET_KEY_BYTES} bytes`);
  }
  return raw;
}

function deriveKey(material: string): Buffer {
  return crypto.createHash("sha256").update(material, "utf8").digest();
}

function sealWithKey(value: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

function openWithKey(body: string, key: Buffer): string {
  const parts = body.split(".");
  if (parts.length !== 3) {
    throw new Error("Secret payload is malformed");
  }
  const [ivText, tagText, encryptedText] = parts;
  if (!ivText || !tagText || !encryptedText) {
    throw new Error("Secret payload is malformed");
  }
  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivText, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedText, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("Secret payload could not be decrypted");
  }
}

export function getSecretEnvelopeVersion(payload: string): 1 | 2 {
  if (payload.startsWith(SECRET_ENVELOPE_V2_PREFIX)) return 2;
  if (payload.startsWith(SECRET_ENVELOPE_V1_PREFIX)) return 1;
  if (/^v\d+:/.test(payload)) {
    throw new Error("Unsupported secret key version");
  }
  return 1;
}

export function encryptSecret(value: string): string {
  const key = deriveKey(encryptionKeyMaterial());
  return `${SECRET_ENVELOPE_V2_PREFIX}${sealWithKey(value, key)}`;
}

export function decryptSecret(payload: string): string {
  if (payload.startsWith(SECRET_ENVELOPE_V2_PREFIX)) {
    const key = deriveKey(encryptionKeyMaterial());
    return openWithKey(payload.slice(SECRET_ENVELOPE_V2_PREFIX.length), key);
  }
  if (payload.startsWith(SECRET_ENVELOPE_V1_PREFIX)) {
    const key = deriveKey(legacyJwtSecret());
    return openWithKey(payload.slice(SECRET_ENVELOPE_V1_PREFIX.length), key);
  }
  if (/^v\d+:/.test(payload)) {
    throw new Error("Unsupported secret key version");
  }
  const key = deriveKey(legacyJwtSecret());
  return openWithKey(payload, key);
}
