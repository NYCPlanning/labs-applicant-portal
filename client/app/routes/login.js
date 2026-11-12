import Route from '@ember/routing/route';
import { inject as service } from '@ember/service';
import window from 'ember-window-mock';

export default class LoginRoute extends Route {
  @service
  session

  // hit /login in backend
  async beforeModel() {
    const code = new URLSearchParams(window.location.search).get('code');
    const { codeVerifier } = this.session.data;
    this.session.set('data.codeVerifier', undefined);

    await this.session.authenticate('authenticator:zap-api-authenticator', {
      code,
      codeVerifier,
      redirectUri: `${window.location.origin}/login`,
    });

    // redirect
    const contact = await this.store.queryRecord('contact', { me: true });
    if (!contact.isNycidValidated) {
      this.transitionTo('auth.validate', { queryParams: { loginEmail: contact.emailaddress1 } });
    }
  }

  afterModel() {
    this.transitionTo('projects');
  }
}
