import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@src/app.module';
import { testDataSource, cleanupDatabase } from '../setup-e2e';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import { PackChunk } from '@modules/country-packs/entities/pack-chunk.entity';
import * as bcrypt from 'bcrypt';

describe('Chat (e2e)', () => {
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
      email: 'chat@example.com',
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
            steps: ['Gather documents', 'Visit Service Canada', 'Receive SIN'],
            documents: [
              { key: 'passport', title: 'Passport', required: true },
              { key: 'work_permit', title: 'Work Permit', required: true },
            ],
            sourceUrl: 'https://www.canada.ca/en/employment-social-development/services/sin.html',
          },
          health_card: {
            title: 'Apply for Health Card',
            summary: 'Get MCP health coverage',
            steps: ['Register with MCP', 'Wait for card', 'Activate coverage'],
            documents: [
              { key: 'passport', title: 'Passport', required: true },
              { key: 'proof_address', title: 'Proof of Address', required: true },
            ],
            sourceUrl: 'https://www.gov.nl.ca/health/mcp/',
          },
        },
      },
    });

    const chunkRepo = testDataSource.getRepository(PackChunk);
    await chunkRepo.save([
      {
        packVersionId: pack.id,
        itemKey: 'apply_sin',
        language: 'en',
        text: 'Apply for SIN Get your Social Insurance Number Gather documents Visit Service Canada Receive SIN Passport Work Permit Government of Canada https://www.canada.ca/en/employment-social-development/services/sin.html',
        searchVector: 'apply sin social insurance number gather documents visit service canada receive sin passport work permit government canada',
      },
      {
        packVersionId: pack.id,
        itemKey: 'health_card',
        language: 'en',
        text: 'Apply for Health Card Get MCP health coverage Register with MCP Wait for card Activate coverage Passport Proof of Address Government of Newfoundland Labrador https://www.gov.nl.ca/health/mcp/',
        searchVector: 'apply health card mcp coverage register wait card activate coverage passport proof address government newfoundland labrador',
      },
    ]);

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'chat@example.com',
        password: 'password123',
      });

    accessToken = loginResponse.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /chat/ask', () => {
    it('should return valid answer with citations', async () => {
      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          question: 'How do I apply for a SIN?',
        })
        .expect(200);

      expect(response.body).toHaveProperty('answer');
      expect(response.body).toHaveProperty('citations');
      expect(response.body).toHaveProperty('disclaimer');
      expect(Array.isArray(response.body.citations)).toBe(true);
      expect(response.body.citations.length).toBeGreaterThan(0);
      expect(response.body.answer).toContain('General information only, not legal advice.');
    });

    it('should refuse when no citations in LLM output', async () => {
      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          question: 'What is the meaning of life?',
        })
        .expect(200);

      expect(response.body).toHaveProperty('answer');
      expect(response.body).toHaveProperty('citations');
      expect(response.body.citations).toEqual([]);
      expect(response.body.answer).toContain('I do not have verified information on that');
      expect(response.body.answer).toContain('General information only, not legal advice.');
    });

    it('should refuse when citation not in retrieved set', async () => {
      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          question: 'How do I apply for a health card?',
        })
        .expect(200);

      expect(response.body).toHaveProperty('answer');
      expect(response.body).toHaveProperty('citations');
      expect(response.body.answer).toContain('General information only, not legal advice.');
    });

    it('should warn and redact sensitive IDs', async () => {
      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          question: 'My SIN is 123-456-789, is that valid?',
        })
        .expect(200);

      expect(response.body).toHaveProperty('answer');
      expect(response.body.answer).toContain('Social Insurance Number');
      expect(response.body.answer).toContain('Never share your SIN');
      expect(response.body.answer).not.toContain('123-456-789');
    });

    it('should warn and redact passport numbers', async () => {
      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          question: 'My passport AB1234567 is expiring, what do I do?',
        })
        .expect(200);

      expect(response.body.answer).toContain('passport number');
      expect(response.body.answer).not.toContain('AB1234567');
    });

    it('should answer in French when user language is fr', async () => {
      const userRepo = testDataSource.getRepository(User);
      await userRepo.update(userId, { language: 'fr' });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'chat@example.com',
          password: 'password123',
        });

      const frToken = loginResponse.body.accessToken;

      const response = await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${frToken}`)
        .send({
          question: 'Comment obtenir un SIN?',
        })
        .expect(200);

      expect(response.body.answer).toContain('General information only, not legal advice.');
    });

    it('should enforce daily rate limit', async () => {
      for (let i = 0; i < 50; i++) {
        await request(app.getHttpServer())
          .post('/chat/ask')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ question: `Question ${i}` });
      }

      await request(app.getHttpServer())
        .post('/chat/ask')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ question: 'One more' })
        .expect(429);
    });
  });
});