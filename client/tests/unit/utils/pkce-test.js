import { returnCodeVerifier, createCodeChallenge } from 'client/utils/pkce';
import { module, test } from 'qunit';

module('Unit | Utility | pkce', function() {
  test('code verifier is 43-128 URL-safe characters (RFC 7636 4.1)', function(assert) {
    const verifier = returnCodeVerifier();

    assert.ok(/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier), verifier);
  });

  test('code verifier is different each time', function(assert) {
    assert.notEqual(returnCodeVerifier(), returnCodeVerifier());
  });

  test('code challenge matches the RFC 7636 Appendix B example', async function(assert) {
    const challenge = await createCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');

    assert.equal(challenge, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});
