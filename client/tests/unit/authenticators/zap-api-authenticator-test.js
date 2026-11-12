import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { Response } from 'ember-cli-mirage';

module('Unit | Authenticators | zap-api-authenticator', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    this.authenticator = this.owner.lookup('authenticator:zap-api-authenticator');
  });

  test('restore keeps a session that has an access_token', async function (assert) {
    const data = { access_token: 'test-zap-token', contactId: '1' };

    assert.deepEqual(await this.authenticator.restore(data), data);
  });

  test('restore rejects a session without an access_token', async function (assert) {
    await assert.rejects(this.authenticator.restore({}));
  });

  test('authenticate sends code, codeVerifier and redirectUri to /login', async function (assert) {
    this.server.get('/login', (schema, { queryParams }) => {
      assert.deepEqual(queryParams, {
        code: 'test-code',
        codeVerifier: 'test-verifier',
        redirectUri: 'http://localhost/login',
      });

      return {
        access_token: 'test-zap-token',
        nycid: { email: 'me@example.org', sub: 'test-sub' },
        contactId: '1',
        emailaddress1: 'me@example.org',
        extra: 'not kept',
      };
    });

    const result = await this.authenticator.authenticate({
      code: 'test-code',
      codeVerifier: 'test-verifier',
      redirectUri: 'http://localhost/login',
    });

    assert.deepEqual(result, {
      access_token: 'test-zap-token',
      nycid: { email: 'me@example.org', sub: 'test-sub' },
      contactId: '1',
      emailaddress1: 'me@example.org',
    });
  });

  test('authenticate rejects with the server errors when /login fails', async function (assert) {
    const errors = [{ code: 'NYCID_CODE_EXCHANGE_FAILED', status: 401 }];

    this.server.get('/login', () => new Response(401, {}, { errors }));

    try {
      await this.authenticator.authenticate({
        code: 'used-code',
        codeVerifier: 'test-verifier',
        redirectUri: 'http://localhost/login',
      });
      assert.ok(false, 'should have thrown');
    } catch (e) {
      assert.deepEqual(e, { errors });
    }
  });
});
