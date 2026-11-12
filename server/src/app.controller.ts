import {
  Controller,
  Get,
  Query,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth/auth.service';
import { ContactService } from './contact/contact.service';

@Controller()
export class AppController {
  constructor(
    private readonly authService: AuthService,
    private readonly contactService: ContactService,
  ) {}

  @Get('/login')
  async login(
    @Query('code') code: string,
    @Query('codeVerifier') codeVerifier: string,
    @Query('redirectUri') redirectUri: string,
  ) {
    try {
      const { ZAPToken, idTokenClaims, contactId } =
        await this.authService.generateNewTokenFromCode(
          code,
          codeVerifier,
          redirectUri,
        );

      const { email, sub, given_name, family_name } = idTokenClaims;
      const { emailaddress1 } =
        await this.contactService.findOneById(contactId);

      return {
        access_token: ZAPToken,
        nycid: { email, sub, given_name, family_name },
        contactId,
        emailaddress1,
      };
    } catch (e) {
      if (e instanceof HttpException) throw e;

      console.log(e);
      throw new HttpException(
        {
          code: 'LOGIN_FAILED',
          title: 'Could not complete login',
          detail: `${e}`,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
