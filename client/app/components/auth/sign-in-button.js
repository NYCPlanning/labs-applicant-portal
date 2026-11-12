import Component from '@glimmer/component';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import window from 'ember-window-mock';
import ENV from '../../config/environment';
import { returnCodeVerifier, createCodeChallenge } from '../../utils/pkce';

export default class SignInButtonComponent extends Component {
  @service
  session;

  @action
  async signIn() {
    const codeVerifier = returnCodeVerifier();
    const codeChallenge = await createCodeChallenge(codeVerifier);
    this.session.set('data.codeVerifier', codeVerifier);
    const redirectUri = encodeURIComponent(`${window.location.origin}/login`);

    const loginLocation = `${ENV.NYCIDLocation}`
      + `&redirect_uri=${redirectUri}`
      + '&code_challenge_method=S256'
      + `&code_challenge=${codeChallenge}`
      + `&scope=${encodeURIComponent(ENV.NYCIDScope)}`;
    window.location.assign(loginLocation);
  }
}
