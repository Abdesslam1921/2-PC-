import { describe, expect, it } from "vitest";

// External dependency: this contract validates real Meta OAuth app
// credentials against graph.facebook.com. Without META_OAUTH_CLIENT_ID/SECRET
// it cannot run, so it is skipped instead of failing locally/CI.
const credentialsConfigured = Boolean(
  process.env.META_OAUTH_CLIENT_ID && process.env.META_OAUTH_CLIENT_SECRET
);

describe.skipIf(!credentialsConfigured)(
  "Meta OAuth application credentials (requires external credentials)",
  () => {
  it("validates the OAuth app credentials against Meta", async () => {
    const appId = process.env.META_OAUTH_CLIENT_ID;
    const appSecret = process.env.META_OAUTH_CLIENT_SECRET;
    expect(appId).toBeTruthy();
    expect(appSecret).toBeTruthy();

    const params = new URLSearchParams({
      client_id: appId!,
      client_secret: appSecret!,
      grant_type: "client_credentials",
    });
    const response = await fetch(
      `https://graph.facebook.com/oauth/access_token?${params.toString()}`
    );
    const payload = (await response.json()) as {
      access_token?: string;
      error?: { message?: string };
    };
    expect(
      response.ok,
      payload.error?.message ?? "Meta OAuth credentials were rejected"
    ).toBe(true);
    expect(typeof payload.access_token).toBe("string");
  }, 20_000);
});
