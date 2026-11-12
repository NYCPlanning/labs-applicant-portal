import Route from '@ember/routing/route';

// Return point after editing the NYC.ID profile (see user-badge.js).
// Name changes are picked up at the next login, when the server
// updates the CRM contact from NYC.ID userinfo, so this route only redirects.
export default class AuthSyncRoute extends Route {
  queryParams = {
    to: {},
  };

  model({ to = '/' }) {
    this.transitionTo(to);
  }
}
