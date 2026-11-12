import crypto from 'crypto';
import jwt from 'jsonwebtoken';

// Fake NYC.ID OIDC provider for e2e tests.
// Must match NYCID_OIDC_ENDPOINT / NYCID_RELYING_PARTY_CLIENT_ID in the mocked env.
export const NYCID_TEST_ENDPOINT = 'https://nycid-oidc.test';
export const NYCID_TEST_CLIENT_ID = 'test-client-id';
const KID = 'test-key';

// Test stand-in for NYC.ID's signing key: private half signs ID tokens,
// public half is served from /.well-known/jwks.
const nycidKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

// A second, unrelated key: tokens signed with it must be rejected.
export const forgedKeys = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

export const TEST_USERINFO = {
  sub: 'test-sub',
  email: 'labs_dl@planning.nyc.gov',
  uid: 'test-guid',
  given_name: 'Test',
  family_name: 'User',
  nycExtEmailValidationFlag: true,
};

export function signIdToken(
  claims: Record<string, any> = {},
  privateKey: crypto.KeyObject = nycidKeys.privateKey,
) {
  return jwt.sign(
    {
      iss: `${NYCID_TEST_ENDPOINT}/`,
      aud: NYCID_TEST_CLIENT_ID,
      sub: TEST_USERINFO.sub,
      exp: Math.floor(Date.now() / 1000) + 60 * 60,
      ...claims,
    },
    privateKey.export({ type: 'pkcs8', format: 'pem' }),
    { algorithm: 'RS256', keyid: KID },
  );
}

// What the fake NYC.ID answers, as [status, body]. Tests change it; resetNycidOidc() restores it.
export const nycidResponses: { token: any[]; userinfo: any[] } = {
  token: [200, {}],
  userinfo: [200, {}],
};

export function resetNycidOidc() {
  nycidResponses.token = [
    200,
    { access_token: 'test-access-token', id_token: signIdToken() },
  ];
  nycidResponses.userinfo = [200, { ...TEST_USERINFO }];
}

export function nycidOidcMock(nock) {
  resetNycidOidc();

  const jwk = (nycidKeys.publicKey as any).export({ format: 'jwk' });

  nock(NYCID_TEST_ENDPOINT)
    .post('/token')
    .reply(() => nycidResponses.token)
    .get('/.well-known/jwks')
    .reply(200, { keys: [{ ...jwk, kid: KID, alg: 'RS256', use: 'sig' }] })
    .get('/userinfo')
    .reply(() => nycidResponses.userinfo)
    .persist();
}
