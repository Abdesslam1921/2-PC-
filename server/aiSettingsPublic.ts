export type AiSettingsRow = {
  provider: string | null;
  apiUrl: string | null;
  model: string | null;
  apiKey?: string | null;
  updatedAt?: Date | null;
};

export type PublicAiSettings = {
  configured: boolean;
  provider: string | null;
  apiUrl: string | null;
  model: string | null;
  updatedAt: Date | null;
};

/** Never expose apiKey to the browser or API responses. */
export function toPublicAiSettings(
  row: AiSettingsRow | null | undefined
): PublicAiSettings {
  if (!row) {
    return {
      configured: false,
      provider: null,
      apiUrl: null,
      model: null,
      updatedAt: null,
    };
  }
  return {
    configured: Boolean(row.apiKey),
    provider: row.provider,
    apiUrl: row.apiUrl,
    model: row.model,
    updatedAt: row.updatedAt ?? null,
  };
}
