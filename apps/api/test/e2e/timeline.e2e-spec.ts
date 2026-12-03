import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@src/app.module';
import { testDataSource, cleanupDatabase } from '../setup-e2e';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import * as bcrypt from 'bcrypt';

describe('Timeline (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let userId: string;
  let packVersionId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    await cleanupDatabase();

    const userRepo = testDataSource.getRepository(User);
    const passwordHash = await bcrypt.hash('password123', 12);
    const user = await userRepo.save({
      email: 'timeline@example.com',
      passwordHash,
      language: 'en',
    });
    userId = user.id;

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'timeline@example.com',
        password: 'password123',
      });

    accessToken = loginResponse.body.accessToken;

    const packRepo = testDataSource.getRepository(CountryPackVersion);
    const pack = await packRepo.save({
      countryCode: 'CA',
      region: 'NL',
      version: 1,
      status: 'published',
      content: {
        items: {
          apply_sin: {
            title: 'Apply for SIN',
            summary: 'Get your Social Insurance Number',
            steps: ['Gather documents', 'Visit Service Canada', 'Receive SIN'],
            documents: [
              { key: 'passport', title: 'Passport', required: true },
              { key: 'work_permit', title: 'Work Permit', required: true },
            ],
            cost: 'Free',
            where: 'Service Canada Centre',
            source: 'Government of Canada',
            verifiedDate: '2024-01-15',
            sourceUrl: 'https://www.canada.ca/en/employment-social-development/services/sin.html',
          },
          open_bank_account: {
            title: 'Open Bank Account',
            summary: 'Open a Canadian bank account',
            steps: ['Choose bank', 'Bring documents', 'Activate account'],
            documents: [
              { key: 'passport', title: 'Passport', required: true },
              { key: 'sin', title: 'SIN', required: true },
            ],
            cost: 'Varies',
            where: 'Bank branch',
            source: 'Canadian Bankers Association',
            verifiedDate: '2024-01-15',
            sourceUrl: 'https://www.cba.ca',
          },
        },
      },
    });
    packVersionId = pack.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('PUT /me/profile', () => {
    it('should create profile and generate timeline', async () => {
      const response = await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        })
        .expect(200);

      expect(response.body).toHaveProperty('destinationRegion', 'NL');
      expect(response.body).toHaveProperty('status', 'worker');
    });

    it('should regenerate timeline on profile update and keep user statuses', async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        })
        .expect(200);

      await request(app.getHttpServer())
        .patch('/me/timeline/apply_sin')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'done',
          clientUpdatedAt: new Date().toISOString(),
        })
        .expect(200);

      const timelineBefore = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const sinItemBefore = timelineBefore.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(sinItemBefore.status).toBe('done');

      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
          jobStartDate: '2024-09-01',
        })
        .expect(200);

      const timelineAfter = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const sinItemAfter = timelineAfter.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(sinItemAfter.status).toBe('done');
    });

    it('should remove not_started items no longer eligible', async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        })
        .expect(200);

      const timeline1 = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(timeline1.body.items.length).toBeGreaterThan(0);

      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'student',
          arrivalDate: '2024-06-15',
          permitType: 'study_permit',
        })
        .expect(200);

      const timeline2 = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const workerOnlyItems = timeline2.body.items.filter((i: any) =>
        i.itemKey.includes('work') || i.itemKey.includes('sin')
      );
      expect(workerOnlyItems.length).toBe(0);
    });
  });

  describe('GET /me/timeline', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        });
    });

    it('should return full timeline with all fields', async () => {
      const response = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('items');
      expect(response.body).toHaveProperty('serverTime');
      expect(Array.isArray(response.body.items)).toBe(true);

      const item = response.body.items[0];
      expect(item).toHaveProperty('itemKey');
      expect(item).toHaveProperty('title');
      expect(item).toHaveProperty('summary');
      expect(item).toHaveProperty('steps');
      expect(item).toHaveProperty('documents');
      expect(item).toHaveProperty('dueDate');
      expect(item).toHaveProperty('priority');
      expect(item).toHaveProperty('status');
      expect(item).toHaveProperty('isOverdue');
      expect(item).toHaveProperty('clientUpdatedAt');
    });
  });

  describe('PATCH /me/timeline/:itemKey', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        });
    });

    it('should update item status with last-write-wins', async () => {
      const clientTime = new Date().toISOString();

      await request(app.getHttpServer())
        .patch('/me/timeline/apply_sin')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'in_progress',
          clientUpdatedAt: clientTime,
        })
        .expect(200);

      const timeline = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const item = timeline.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(item.status).toBe('in_progress');
    });

    it('should reject stale updates', async () => {
      const clientTime = new Date().toISOString();

      await request(app.getHttpServer())
        .patch('/me/timeline/apply_sin')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'in_progress',
          clientUpdatedAt: clientTime,
        })
        .expect(200);

      const oldTime = new Date(Date.now() - 10000).toISOString();
      await request(app.getHttpServer())
        .patch('/me/timeline/apply_sin')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'done',
          clientUpdatedAt: oldTime,
        })
        .expect(400);
    });

    it('should reject future timestamps', async () => {
      const futureTime = new Date(Date.now() + 120000).toISOString();
      await request(app.getHttpServer())
        .patch('/me/timeline/apply_sin')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'done',
          clientUpdatedAt: futureTime,
        })
        .expect(400);
    });
  });

  describe('POST /me/sync', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        });
    });

    it('should apply newer writes and reject older', async () => {
      const now = new Date();
      const older = new Date(now.getTime() - 5000).toISOString();
      const newer = new Date(now.getTime() + 5000).toISOString();

      await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [
            { itemKey: 'apply_sin', status: 'done', clientUpdatedAt: older },
          ],
          documents: [],
        })
        .expect(200);

      let timeline = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      let item = timeline.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(item.status).toBe('done');

      await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [
            { itemKey: 'apply_sin', status: 'not_started', clientUpdatedAt: newer },
          ],
          documents: [],
        })
        .expect(200);

      timeline = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      item = timeline.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(item.status).toBe('not_started');

      await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [
            { itemKey: 'apply_sin', status: 'in_progress', clientUpdatedAt: older },
          ],
          documents: [],
        })
        .expect(200);

      timeline = await request(app.getHttpServer())
        .get('/me/timeline')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      item = timeline.body.items.find((i: any) => i.itemKey === 'apply_sin');
      expect(item.status).toBe('not_started');
    });

    it('should sync document marks with last-write-wins', async () => {
      const now = new Date();
      const older = new Date(now.getTime() - 5000).toISOString();
      const newer = new Date(now.getTime() + 5000).toISOString();

      await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [],
          documents: [
            { itemKey: 'apply_sin', documentKey: 'passport', state: 'have', clientUpdatedAt: older },
          ],
        })
        .expect(200);

      await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [],
          documents: [
            { itemKey: 'apply_sin', documentKey: 'passport', state: 'need', clientUpdatedAt: newer },
          ],
        })
        .expect(200);

      const response = await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [],
          documents: [
            { itemKey: 'apply_sin', documentKey: 'passport', state: 'have', clientUpdatedAt: older },
          ],
        })
        .expect(200);

      const doc = response.body.documents.find(
        (d: any) => d.itemKey === 'apply_sin' && d.documentKey === 'passport'
      );
      expect(doc.state).toBe('need');
    });

    it('should return merged timeline and server_time', async () => {
      const response = await request(app.getHttpServer())
        .post('/me/sync')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          changes: [
            { itemKey: 'apply_sin', status: 'done', clientUpdatedAt: new Date().toISOString() },
          ],
          documents: [
            { itemKey: 'apply_sin', documentKey: 'passport', state: 'have', clientUpdatedAt: new Date().toISOString() },
          ],
        })
        .expect(200);

      expect(response.body).toHaveProperty('timeline');
      expect(response.body).toHaveProperty('documents');
      expect(response.body).toHaveProperty('serverTime');
      expect(Array.isArray(response.body.timeline)).toBe(true);
      expect(Array.isArray(response.body.documents)).toBe(true);
    });
  });

  describe('PUT /me/documents/:itemKey/:docKey', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .put('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          destinationRegion: 'NL',
          status: 'worker',
          arrivalDate: '2024-06-15',
          permitType: 'work_permit',
        });
    });

    it('should update document mark', async () => {
      const response = await request(app.getHttpServer())
        .put('/me/documents/apply_sin/passport')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          state: 'have',
          clientUpdatedAt: new Date().toISOString(),
        })
        .expect(200);

      expect(response.body).toHaveProperty('itemKey', 'apply_sin');
      expect(response.body).toHaveProperty('documentKey', 'passport');
      expect(response.body).toHaveProperty('state', 'have');
    });

    it('should reject stale document updates', async () => {
      const now = new Date().toISOString();
      const old = new Date(Date.now() - 10000).toISOString();

      await request(app.getHttpServer())
        .put('/me/documents/apply_sin/passport')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ state: 'have', clientUpdatedAt: now })
        .expect(200);

      await request(app.getHttpServer())
        .put('/me/documents/apply_sin/passport')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ state: 'need', clientUpdatedAt: old })
        .expect(400);
    });
  });
});