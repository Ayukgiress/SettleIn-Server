import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@src/app.module';
import { testDataSource, cleanupDatabase } from '../setup-e2e';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { DocumentMark } from '@modules/timeline/entities/document-mark.entity';
import { ChatLog } from '@modules/chat/entities/chat-log.entity';
import { RefreshToken } from '@modules/auth/entities/refresh-token.entity';
import { AnalyticsEvent } from '@modules/analytics/entities/analytics-event.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import * as bcrypt from 'bcrypt';

describe('User Deletion (e2e)', () => {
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
      email: 'delete@example.com',
      passwordHash,
      language: 'en',
    });
    userId = user.id;

    const profileRepo = testDataSource.getRepository(UserProfile);
    await profileRepo.save({
      userId,
      destinationRegion: 'NL',
      status: 'worker',
      arrivalDate: new Date('2024-06-15'),
      permitType: 'work_permit',
    });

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
            steps: ['Gather documents', 'Visit Service Canada'],
            documents: [{ key: 'passport', title: 'Passport', required: true }],
          },
        },
      },
    });

    const timelineRepo = testDataSource.getRepository(TimelineItem);
    await timelineRepo.save({
      userId,
      packVersionId: pack.id,
      itemKey: 'apply_sin',
      dueDate: new Date('2024-07-01'),
      status: 'not_started',
      priority: 1,
      clientUpdatedAt: new Date(),
    });

    const docMarkRepo = testDataSource.getRepository(DocumentMark);
    await docMarkRepo.save({
      userId,
      itemKey: 'apply_sin',
      documentKey: 'passport',
      state: 'need',
      clientUpdatedAt: new Date(),
    });

    const chatLogRepo = testDataSource.getRepository(ChatLog);
    await chatLogRepo.save({
      userId,
      question: 'Test question',
      answer: 'Test answer',
      sources: [],
      refused: false,
    });

    const refreshTokenRepo = testDataSource.getRepository(RefreshToken);
    await refreshTokenRepo.save({
      userId,
      tokenHash: 'hash123',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const analyticsRepo = testDataSource.getRepository(AnalyticsEvent);
    await analyticsRepo.save({
      userId,
      eventName: 'onboarding_completed',
      props: { step: 3 },
    });

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'delete@example.com',
        password: 'password123',
      });

    accessToken = loginResponse.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('DELETE /me', () => {
    it('should delete user and all associated data', async () => {
      await request(app.getHttpServer())
        .delete('/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const userRepo = testDataSource.getRepository(User);
      const user = await userRepo.findOne({ where: { id: userId }, withDeleted: true });
      expect(user).toBeDefined();
      expect(user!.deletedAt).not.toBeNull();

      const profileRepo = testDataSource.getRepository(UserProfile);
      const profile = await profileRepo.findOne({ where: { userId } });
      expect(profile).toBeNull();

      const timelineRepo = testDataSource.getRepository(TimelineItem);
      const timelineItems = await timelineRepo.find({ where: { userId } });
      expect(timelineItems).toHaveLength(0);

      const docMarkRepo = testDataSource.getRepository(DocumentMark);
      const docMarks = await docMarkRepo.find({ where: { userId } });
      expect(docMarks).toHaveLength(0);

      const chatLogRepo = testDataSource.getRepository(ChatLog);
      const chatLogs = await chatLogRepo.find({ where: { userId } });
      expect(chatLogs).toHaveLength(0);

      const refreshTokenRepo = testDataSource.getRepository(RefreshToken);
      const refreshTokens = await refreshTokenRepo.find({ where: { userId } });
      expect(refreshTokens).toHaveLength(0);

      const analyticsRepo = testDataSource.getRepository(AnalyticsEvent);
      const analyticsEvents = await analyticsRepo.find({ where: { userId } });
      expect(analyticsEvents).toHaveLength(0);
    });

    it('should not allow access after deletion', async () => {
      await request(app.getHttpServer())
        .delete('/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get('/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    });
  });
});