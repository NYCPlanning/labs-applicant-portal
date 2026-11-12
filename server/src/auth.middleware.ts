import { Injectable, NestMiddleware } from '@nestjs/common';
import { AuthService } from './auth/auth.service';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private readonly authService: AuthService) {}

  async use(req: any, res: any, next: () => void) {
    // skip for the login route
    const authAllowList =
      req.originalUrl.includes('login') ||
      req.originalUrl.includes('contacts?email');

    if (authAllowList) {
      next();

      return;
    }

    req.session = false;

    const { authorization = '', referer } = req.headers;
    const token = authorization.split(' ')[1];

    try {
      // this promise will throw if invalid
      let validatedToken = await this.authService.validateCurrentToken(token);

      // the referer is the domain issuing the request. in this case, it'll be the client domain,
      if (referer) {
        // which includes the query params
        const refererParams = new URL(referer);
        const email = refererParams.searchParams.get('email'); // the query param, email, sent from the client. this is who the "Creeper" wants to be.
        const { mail: userEmail } = validatedToken; // the "creepers" actual email, for verification.

        if (
          email &&
          (userEmail === 'dcpcreeper@gmail.com' ||
            userEmail.includes('@planning.nyc.gov'))
        ) {
          // simply include the "creeper" param in the session
          validatedToken = {
            ...validatedToken,
            creeperTargetEmail: email,
          };
        }
      }

      req.session = validatedToken;

      next();
    } catch (e) {
      next();
    }
  }
}
