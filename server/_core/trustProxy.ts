/**
 * Express `trust proxy` is OFF by default (fail-closed) and only enabled when
 * the operator explicitly sets TRUST_PROXY in the environment.
 *
 * Accepted values:
 *  - unset / 0 / false / off / no / invalid → false (disabled)
 *  - positive integer → number of trusted proxy hops (e.g. 1)
 *  - true / on / yes → trust all proxies (only for controlled deployments)
 *  - loopback / linklocal / uniquelocal → Express named presets
 *  - comma-separated IPs / subnets (digits, hex, dots, colons, slashes) → Express list
 */
export type TrustProxySetting = false | true | number | string;

export function resolveTrustProxy(
  env: Record<string, string | undefined> = process.env
): TrustProxySetting {
  const raw = (env.TRUST_PROXY ?? "").trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  if (["0", "false", "off", "no"].includes(lower)) return false;
  if (["true", "on", "yes"].includes(lower)) return true;
  if (/^\d+$/.test(raw)) {
    const hops = Number(raw);
    return Number.isSafeInteger(hops) && hops > 0 ? hops : false;
  }
  if (["loopback", "linklocal", "uniquelocal"].includes(lower)) return lower;
  const tokens = raw
    .split(",")
    .map(token => token.trim())
    .filter(Boolean);
  if (!tokens.length) return false;
  const validIpOrSubnet = (token: string) => {
    const [address, prefix, ...rest] = token.split("/");
    if (rest.length || !address) return false;
    if (prefix !== undefined && !/^\d{1,3}$/.test(prefix)) return false;
    if (prefix !== undefined && Number(prefix) > 128) return false;
    if (address.includes(":")) {
      return /^[0-9a-fA-F:]+$/.test(address) && address.includes("::") || /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/.test(address) || /^([0-9a-fA-F]{1,4}:){1,7}:$/.test(address) || /^:(:[0-9a-fA-F]{1,4}){1,7}$/.test(address);
    }
    const octets = address.split(".");
    return (
      octets.length === 4 &&
      octets.every(octet => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)
    );
  };
  if (tokens.every(validIpOrSubnet)) return raw;
  return false;
}

export function applyTrustProxy(
  app: { set: (key: string, value: unknown) => unknown },
  env: Record<string, string | undefined> = process.env
): TrustProxySetting {
  const setting = resolveTrustProxy(env);
  if (setting !== false) {
    app.set("trust proxy", setting);
  }
  return setting;
}
