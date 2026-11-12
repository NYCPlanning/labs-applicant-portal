import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { oauthMock } from './helpers/mocks/oauth';
import {
  nycidOidcMock,
  nycidResponses,
  resetNycidOidc,
  signIdToken,
  forgedKeys,
  TEST_USERINFO,
  NYCID_TEST_ENDPOINT,
  NYCID_TEST_CLIENT_ID,
} from './helpers/mocks/nycid-oidc';
import jwt from 'jsonwebtoken';
import { AppModule } from './../src/app.module';
import { HttpExceptionFilter } from './../src/http-exception.filter';
import { v4 as uuidv4 } from 'uuid';
import nock from 'nock';
import mockedEnv from 'mocked-env';
import { SharepointService } from 'src/sharepoint/sharepoint.service';
import { SharepointServiceMock } from './helpers/mocks/sharepoint.service.mock';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  // bodies of CRM contact updates (PATCH), e.g. from linking the NYC.ID GUID
  let contactUpdates: Record<string, any>[] = [];

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SharepointService)
      .useValue(SharepointServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  beforeAll(function () {
    // Mocks the local environment with dummy data so the app can boot
    mockedEnv({
      CRM_HOST: 'https://dcppfsuat2.crm9.dynamics.com',
      AUTHORITY_HOST_URL: 'https://login.microsoftonline.com',
      CRM_URL_PATH: '/api/data/v9.1/',
      CLIENT_ID: 'test',
      CLIENT_SECRET: 'test',
      TENANT_ID: 'test',
      TOKEN_PATH: '/oauth2/token',

      SHAREPOINT_CLIENT_ID: 'sharepointClientId',
      SHAREPOINT_CLIENT_SECRET: 'sharepointClientSecret',
      SHAREPOINT_SITE_ID: 'sharepointSiteId',

      ZAP_TOKEN_SECRET: 'test',
      NYCID_TOKEN_SECRET: 'test',
      NYCID_OIDC_ENDPOINT: NYCID_TEST_ENDPOINT,
      NYCID_RELYING_PARTY_CLIENT_ID: NYCID_TEST_CLIENT_ID,
    });

    oauthMock(nock);
    nycidOidcMock(nock);

    const scope = nock('https://dcppfsuat2.crm9.dynamics.com');

    // mock a dummy contact throughout to support doLogin()
    scope
      .get((uri) => uri.includes('api/data/v9.1/contacts'))
      .reply(200, {
        value: [
          {
            contactid: 'test',
            emailaddress1: 'labs_dl@planning.nyc.gov',
          },
        ],
        '@odata.context': '',
      })
      .persist();

    scope
      .post((uri) => uri.includes('api/data/v9.1/contacts'))
      .reply(201, function (uri, requestBody: Record<string, any>) {
        return { ...requestBody, contactid: uuidv4() };
      })
      .persist();

    scope
      .patch((uri) => uri.includes('api/data/v9.1/contacts'))
      .reply(204, (uri, requestBody: Record<string, any>) => {
        contactUpdates.push(requestBody);
        return '';
      })
      .persist();
  });

  beforeEach(() => {
    resetNycidOidc();
    contactUpdates = [];
  });

  it('/contacts (GET) is not authenticated', () => {
    return request(app.getHttpServer()).get('/contacts').expect(200);
  });

  describe('/login (GET)', () => {
    const loginParams = {
      code: 'test-code',
      codeVerifier: 'test-verifier',
      redirectUri: 'https://local.planninglabs.nyc:4200/login',
    };
    const login = (query: Record<string, string> = loginParams) =>
      request(app.getHttpServer()).get('/login').query(query);

    it('returns a ZAP token for the CRM contact and links the NYC.ID GUID', async () => {
      const { body } = await login().expect(200);

      expect(body).toMatchObject({
        contactId: 'test',
        emailaddress1: TEST_USERINFO.email,
        nycid: { email: TEST_USERINFO.email, sub: TEST_USERINFO.sub },
      });
      expect(jwt.verify(body.access_token, 'test')).toMatchObject({
        contactId: 'test',
        mail: TEST_USERINFO.email,
        GUID: TEST_USERINFO.uid,
      });
      // validated email + contact without this GUID -> GUID saved on the contact
      expect(contactUpdates).toContainEqual(
        expect.objectContaining({ dcp_nycid_guid: TEST_USERINFO.uid }),
      );
    });

    it('rejects a request missing login params', async () => {
      const { body } = await login({ code: 'test-code' }).expect(400);

      expect(body.errors[0]).toMatchObject({
        code: 'MISSING_LOGIN_PARAMS',
        status: 400,
      });
    });

    it('rejects a code NYC.ID does not accept', async () => {
      nycidResponses.token = [400, { error: 'invalid_grant' }];

      const { body } = await login().expect(401);

      expect(body.errors[0]).toMatchObject({
        code: 'NYCID_CODE_EXCHANGE_FAILED',
        title: 'Could not complete NYC.ID login',
        status: 401,
      });
    });

    it('rejects an ID token not signed by NYC.ID', async () => {
      nycidResponses.token = [
        200,
        {
          access_token: 'test-access-token',
          id_token: signIdToken({}, forgedKeys.privateKey),
        },
      ];

      const { body } = await login().expect(401);

      expect(body.errors[0].code).toBe('INVALID_NYCID_ID_TOKEN');
      expect(body.errors[0].detail).toContain('invalid signature');
    });

    it('rejects userinfo for a different user than the ID token', async () => {
      nycidResponses.userinfo = [200, { ...TEST_USERINFO, sub: 'someone-else' }];

      const { body } = await login().expect(401);

      expect(body.errors[0].code).toBe('NYCID_USERINFO_MISMATCH');
    });
  });
});
