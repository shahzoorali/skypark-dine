/**
 * "Sign in with Google" (OAuth 2.0 authorization-code flow, no library).
 *
 * Settings: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. Authorised redirect URI in
 * Google Cloud: <PUBLIC_BASE_URL>/api/auth/google/callback (and
 * http://localhost:3000/api/auth/google/callback for development).
 *
 * The id_token comes straight from Google's token endpoint over TLS, so its
 * claims are trusted without checking the signature (Google's documented
 * shortcut); we still check audience, issuer, expiry and verified email.
 */

export const STATE_COOKIE = 'sp_oauth';

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Production uses the fixed public address; development uses whatever host served the request. */
export function publicOrigin(request: Request): string {
  // Behind Amplify the request URL is the internal localhost:3000, never the guest's address.
  return process.env.NODE_ENV === 'production' && process.env.PUBLIC_BASE_URL
    ? process.env.PUBLIC_BASE_URL.replace(/\/$/, '')
    : new URL(request.url).origin;
}

export function redirectUri(request: Request): string {
  return `${publicOrigin(request)}/api/auth/google/callback`;
}

export function authUrl(request: Request, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export interface GoogleUser { sub: string; email: string; name?: string; picture?: string }

export async function exchangeCode(request: Request, code: string): Promise<GoogleUser> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(request),
      grant_type: 'authorization_code',
    }),
  });
  const data = (await response.json()) as { id_token?: string; error?: string };
  if (!response.ok || !data.id_token) throw new Error(`Google token exchange failed: ${data.error ?? response.status}`);
  const claims = JSON.parse(Buffer.from(data.id_token.split('.')[1], 'base64url').toString('utf8')) as Record<string, unknown>;
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('Google token for another app');
  if (claims.iss !== 'https://accounts.google.com' && claims.iss !== 'accounts.google.com') throw new Error('Unexpected issuer');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) throw new Error('Google token expired');
  if (claims.email_verified !== true || typeof claims.email !== 'string') throw new Error('Google email not verified');
  return {
    sub: String(claims.sub),
    email: claims.email.toLowerCase(),
    name: typeof claims.name === 'string' ? claims.name.slice(0, 80) : undefined,
    picture: typeof claims.picture === 'string' && claims.picture.startsWith('https://') ? claims.picture : undefined,
  };
}

/** Only same-site paths are allowed as the page to return to. */
export function safeReturnTo(value: string | null | undefined): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value.slice(0, 300) : '/';
}
