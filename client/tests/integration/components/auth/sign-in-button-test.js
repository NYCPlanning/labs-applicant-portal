import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { click, render, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import window, { setupWindowMock } from 'ember-window-mock';
import ENV from '../../../../config/environment';
import { createCodeChallenge } from '../../../../utils/pkce';

module('Integration | Component | auth/sign-in-button', function(hooks) {
  setupRenderingTest(hooks);
  setupWindowMock(hooks);

  test('it does not redirect until clicked', async function(assert) {
    await render(hbs`<Auth::SignInButton />`);

    assert.dom('[data-test-login="do-login"]').exists();
    assert.notOk(window.location.href.includes(ENV.NYCIDLocation));
  });

  test('clicking redirects to NYC.ID with a PKCE challenge for the saved verifier', async function(assert) {
    // read before clicking: the mocked redirect changes window.location to NYC.ID
    const appOrigin = window.location.origin;

    await render(hbs`<Auth::SignInButton />`);
    await click('[data-test-login="do-login"]');
    await waitUntil(() => window.location.href.includes(ENV.NYCIDLocation));

    const { codeVerifier } = this.owner.lookup('service:session').data;
    const params = new URL(window.location.href).searchParams;

    assert.ok(codeVerifier, 'code verifier is saved in the session for /login');
    assert.equal(params.get('redirect_uri'), `${appOrigin}/login`);
    assert.equal(params.get('scope'), ENV.NYCIDScope);
    assert.equal(params.get('code_challenge_method'), 'S256');
    assert.equal(params.get('code_challenge'), await createCodeChallenge(codeVerifier));
  });
});
