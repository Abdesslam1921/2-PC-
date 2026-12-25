import { checkRateLimit, resetRateLimit } from "./rateLimit";

export const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_EMAIL_IP_LIMIT = 10;
export const LOGIN_IP_LIMIT = 50;

type RequestLike = {
  ip?: string;
  socket?: { remoteAddress?: string | null } | null;
};

export function loginClientIp(req: RequestLike): string {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  return String(ip).slice(0, 120);
}

export function loginRateLimitKeys(ip: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return {
    emailIpKey: `auth:login:${ip}:${normalizedEmail}`,
    ipKey: `auth:login:ip:${ip}`,
  };
}

export function checkLoginRateLimit(ip: string, email: string): boolean {
  const { emailIpKey, ipKey } = loginRateLimitKeys(ip, email);
  if (
    !checkRateLimit(
      emailIpKey,
      LOGIN_EMAIL_IP_LIMIT,
      LOGIN_RATE_WINDOW_MS
    )
  ) {
    return false;
  }
  return checkRateLimit(ipKey, LOGIN_IP_LIMIT, LOGIN_RATE_WINDOW_MS);
}

export function resetLoginRateLimit(ip: string, email: string) {
  const { emailIpKey, ipKey } = loginRateLimitKeys(ip, email);
  resetRateLimit(emailIpKey);
  resetRateLimit(ipKey);
}
