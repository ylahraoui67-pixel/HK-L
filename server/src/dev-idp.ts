// Local OpenID Connect provider for development and tests only (panva/oidc-provider).
// Its built-in development login screen accepts any user name, so two local test users
// are simply two names, for example "youssef" and "anas". Never expose it beyond 127.0.0.1.
import Provider from 'oidc-provider';
import { loadConfig } from './config.ts';

export function createDevIdp(opts: { issuer: string; clientId: string; clientSecret: string; redirectUri: string; cookieKey: string }) {
  const provider = new Provider(opts.issuer, {
    clients: [{
      client_id: opts.clientId, client_secret: opts.clientSecret, redirect_uris: [opts.redirectUri],
      grant_types: ['authorization_code'], response_types: ['code'], token_endpoint_auth_method: 'client_secret_basic',
    }],
    pkce: { required: () => true },
    cookies: { keys: [opts.cookieKey] },
    claims: { openid: ['sub'], profile: ['name'] },
    features: { devInteractions: { enabled: true } },
    async findAccount(_ctx, id) {
      return { accountId: id, async claims() { return { sub: id, name: id }; } };
    },
  });
  return provider;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  if (!config.DEV_IDP_COOKIE_KEY || config.DEV_IDP_COOKIE_KEY.length < 32) throw new Error('Set DEV_IDP_COOKIE_KEY (npm run env:init)');
  const issuer = new URL(config.OIDC_ISSUER);
  if (!['127.0.0.1', 'localhost'].includes(issuer.hostname)) throw new Error('The development provider only runs on 127.0.0.1 or localhost');
  const provider = createDevIdp({ issuer: config.OIDC_ISSUER, clientId: config.OIDC_CLIENT_ID, clientSecret: config.OIDC_CLIENT_SECRET,
    redirectUri: config.HKL_ORIGIN + '/auth/callback', cookieKey: config.DEV_IDP_COOKIE_KEY });
  provider.listen(config.DEV_IDP_PORT, issuer.hostname, () => console.log(`Development OIDC provider on ${config.OIDC_ISSUER} (any user name signs in)`));
}
