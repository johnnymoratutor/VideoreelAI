export const YOUTUBE_MINIMAL_UPLOAD_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
] as const;

export const YOUTUBE_ANALYTICS_OPTIONAL_SCOPE =
  'https://www.googleapis.com/auth/yt-analytics.readonly';

export interface YouTubeOAuthCredentials {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
}

export interface YouTubeFetchLike {
  (
    url: string,
    init?: {
      method?: string;
      headers?: Record<string, string>;
      body?: string | Uint8Array | Buffer;
    },
  ): Promise<{
    ok: boolean;
    status: number;
    headers?: { get(name: string): string | null };
    text(): Promise<string>;
  }>;
}

/**
 * Strips any OAuth tokens, client secrets, or refresh tokens before logging or returning errors.
 */
export function sanitizeYouTubeSecrets(raw: string): string {
  return raw
    .replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_ACCESS_TOKEN]')
    .replace(/1\/\/[A-Za-z0-9._-]+/g, '[REDACTED_REFRESH_TOKEN]')
    .replace(/GOCSPX-[A-Za-z0-9._-]+/g, '[REDACTED_CLIENT_SECRET]')
    .replace(/(client_secret|refresh_token|access_token)=[^&\s]+/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
}

export function getYouTubeCredentialsStatus(): {
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  refreshTokenConfigured: boolean;
  readyForLiveOAuth: boolean;
} {
  const clientIdConfigured = Boolean(process.env.YOUTUBE_CLIENT_ID?.trim());
  const clientSecretConfigured = Boolean(process.env.YOUTUBE_CLIENT_SECRET?.trim());
  const refreshTokenConfigured = Boolean(process.env.YOUTUBE_REFRESH_TOKEN?.trim());
  return {
    clientIdConfigured,
    clientSecretConfigured,
    refreshTokenConfigured,
    readyForLiveOAuth: clientIdConfigured && clientSecretConfigured && refreshTokenConfigured,
  };
}

/**
 * Builds the official Google OAuth 2.0 consent URL requesting strictly minimal scopes.
 */
export function buildYouTubeOAuthConsentUrl(options: {
  clientId: string;
  redirectUri: string;
  includeAnalyticsReadScope?: boolean;
  state?: string;
}): string {
  const scopes: string[] = [...YOUTUBE_MINIMAL_UPLOAD_SCOPES];
  if (options.includeAnalyticsReadScope) {
    scopes.push(YOUTUBE_ANALYTICS_OPTIONAL_SCOPE);
  }
  const params = new URLSearchParams({
    client_id: options.clientId,
    redirect_uri: options.redirectUri,
    response_type: 'code',
    scope: scopes.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
  });
  if (options.state) params.set('state', options.state);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Exchanges a Google OAuth 2.0 refresh token for a fresh short-lived access_token
 * using official https://oauth2.googleapis.com/token (never stores access tokens on disk).
 */
export class YouTubeOAuthTokenManager {
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly refreshToken?: string;
  private readonly fetchFn: YouTubeFetchLike;
  private cachedAccessToken?: string;
  private cachedExpiresAtMs = 0;

  constructor(
    creds: YouTubeOAuthCredentials = {},
    fetchFn: YouTubeFetchLike = fetch as unknown as YouTubeFetchLike,
  ) {
    let cid = (creds.clientId ?? process.env.YOUTUBE_CLIENT_ID)?.trim();
    let csec = (creds.clientSecret ?? process.env.YOUTUBE_CLIENT_SECRET)?.trim();
    if (cid?.startsWith('GOCSPX-') && csec?.endsWith('.apps.googleusercontent.com')) {
      [cid, csec] = [csec, cid];
    }
    this.clientId = cid;
    this.clientSecret = csec;
    this.refreshToken = (creds.refreshToken ?? process.env.YOUTUBE_REFRESH_TOKEN)?.trim();
    this.fetchFn = fetchFn;
  }

  public async getAccessToken(forceRefresh = false): Promise<string> {
    if (!forceRefresh && this.cachedAccessToken && Date.now() < this.cachedExpiresAtMs - 60_000) {
      return this.cachedAccessToken;
    }

    if (!this.clientId?.trim() || !this.clientSecret?.trim() || !this.refreshToken?.trim()) {
      throw new Error(
        'Faltan credenciales seguras OAuth 2.0 de YouTube (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET y YOUTUBE_REFRESH_TOKEN).',
      );
    }

    const body = new URLSearchParams({
      client_id: this.clientId.trim(),
      client_secret: this.clientSecret.trim(),
      refresh_token: this.refreshToken.trim(),
      grant_type: 'refresh_token',
    }).toString();

    const res = await this.fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body,
    });
    const text = await res.text();
    if (!res.ok) {
      const hint = /invalid_grant/i.test(text)
        ? ' (Si tu pantalla OAuth en Google Cloud está en modo "Testing", los refresh tokens expiran cada 7 días; renueva la autorización o pásala a "In production".)'
        : '';
      throw new Error(
        `Error renovando token OAuth 2.0 de YouTube (HTTP ${res.status}): ${sanitizeYouTubeSecrets(text.slice(0, 220))}${hint}`,
      );
    }

    const parsed = JSON.parse(text) as { access_token?: string; expires_in?: number };
    if (!parsed.access_token) {
      throw new Error('Google OAuth 2.0 no devolvió un access_token válido.');
    }

    this.cachedAccessToken = parsed.access_token;
    const ttlSec = typeof parsed.expires_in === 'number' ? parsed.expires_in : 3500;
    this.cachedExpiresAtMs = Date.now() + ttlSec * 1000;
    return this.cachedAccessToken;
  }
}
