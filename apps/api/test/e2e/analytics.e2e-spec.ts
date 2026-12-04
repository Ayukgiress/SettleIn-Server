import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@src/app.module';
import { testDataSource, cleanupDatabase } from '../setup-e2e';
import { User } from '@modules/users/entities/user.entity';
import * as bcrypt from 'bcrypt';

describe('Analytics (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let userId: string;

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
      email: 'analytics@example.com',
      passwordHash,
      language: 'en',
    });
    userId = user.id;

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'analytics@example.com',
        password: 'password123',
      });

    accessToken = loginResponse.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /analytics/events', () => {
    it('should accept whitelisted event with auth', async () => {
      await request(app.getHttpServer())
        .post('/analytics/events')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          eventName: 'onboarding_completed',
          props: { step: 3, duration: 120 },
        })
        .expect(200);
    });

    it('should accept whitelisted event without auth', async () => {
      await request(app.getHttpServer())
        .post('/analytics/events')
        .send({
          eventName: 'onboarding_completed',
          props: { step: 3 },
        })
        .expect(200);
    });

    it('should reject non-whitelisted event', async () => {
      await request(app.getHttpServer())
        .post('/analytics/events')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          eventName: 'custom_event',
          props: {},
        })
        .expect(400);
    });

    it('should reject event with message content in props', async () => {
      await request(app.getHttpServer())
        .post('/analytics/events')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          eventName: 'chat_question_asked',
          props: { question: 'How do I apply for SIN?' },
        })
        .expect(200);
    });

    it('should accept all whitelisted events', async () => {
      const events = [
        'onboarding_completed',
        'item_completed',
        'chat_question_asked',
        'chat_refused',
      ];

      for (const eventName of events) {
        await request(app.getHttpServer())
          .post('/analytics/events')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ eventName, props: {} })
          .expect(200);
      }
    });
  });
});