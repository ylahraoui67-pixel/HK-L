// OpenID Connect client (authorization code flow with PKCE) through openid-client.
// The provider configuration is discovered lazily and cached, so the service starts and
// serves the offline app even when the provider is unreachable.
import * as oidc from 'openid-client';
import type { Config } from './config.ts';

export interface Identity { issuer: string; subject: string; name: string | null }
export interface LoginStart { url: string; verifier: string; state: string; nonce: string }

export function createOidc(config: Config) {
  let discovered: Promise<oidc.Configuration> | null = null;
  const redirectUri = config.HKL_ORIGIN + '/auth/callback';
  const discover = () => {
    discovered ??= oidc.discovery(new URL(config.OIDC_ISSUER), config.OIDC_CLIENT_ID,
      { client_secret: config.OIDC_CLIENT_SECRET }, oidc.ClientSecretBasic(config.OIDC_CLIENT_SECRET),
      { execute: config.OIDC_ALLOW_INSECURE_HTTP ? [oidc.allowInsecureRequests] : [], timeout: 5 })
      .catch(err => { discovered = null; throw err; });
    return discovered;
  };
  return {
    async start(): Promise<LoginStart> {
      const server = await discover();
      const verifier = oidc.randomPKCECodeVerifier();
      const state = oidc.randomState(), nonce = oidc.randomNonce();
      const url = oidc.buildAuthorizationUrl(server, {
        redirect_uri: redirectUri, scope: 'openid profile', state, nonce,
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256',
      });
      return { url: url.href, verifier, state, nonce };
    },
    async finish(currentUrl: URL, expected: { verifier: string; state: string; nonce: string }): Promise<Identity> {
      const server = await discover();
      const tokens = await oidc.authorizationCodeGrant(server, currentUrl, {
        pkceCodeVerifier: expected.verifier, expectedState: expected.state, expectedNonce: expected.nonce,
      });
      const claims = tokens.claims();
      if (!claims?.sub) throw new Error('ID token without subject');
      let name = typeof claims.name === 'string' ? claims.name : null;
      // Many providers send profile claims only from the userinfo endpoint.
      if (!name && tokens.access_token) {
        const info = await oidc.fetchUserInfo(server, tokens.access_token, claims.sub).catch(() => null);
        if (info && typeof info.name === 'string') name = info.name;
      }
      name = name ? name.slice(0, 120) : null;
      // Only the identity is kept. Access and ID tokens are not stored.
      return { issuer: String(claims.iss), subject: claims.sub, name };
    },
  };
}
export type Oidc = ReturnType<typeof createOidc>;
