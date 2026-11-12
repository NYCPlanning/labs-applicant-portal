import jwt from 'jsonwebtoken';

// Signs a ZAP token directly, skipping the NYC.ID login.
// Auth only checks the signature (ZAP_TOKEN_SECRET = 'test') and a contactId.
export const doLogin = (contactId = 'test'): string =>
  jwt.sign(
    {
      contactId,
      mail: 'labs_dl@planning.nyc.gov',
      exp: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
    },
    'test',
  );
