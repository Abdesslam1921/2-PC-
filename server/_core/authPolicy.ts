export function parseBooleanFlag(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return null;
}

/**
 * Public self-registration is closed by default in production. Development and
 * test keep the previous behavior unless explicitly overridden.
 */
export function isPublicRegistrationEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const explicit = parseBooleanFlag(env.ALLOW_PUBLIC_REGISTRATION);
  if (explicit !== null) return explicit;
  return env.NODE_ENV !== "production";
}

/** Google sign-in is off by default; it requires both the flag and credentials. */
export function isGoogleLoginEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return parseBooleanFlag(env.GOOGLE_LOGIN_ENABLED) === true;
}

export function googleCredentialsConfigured(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET);
}

export function isGoogleLoginAvailable(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return isGoogleLoginEnabled(env) && googleCredentialsConfigured(env);
}
