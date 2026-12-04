import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@src/app.module';
import { testDataSource, cleanupDatabase } from '../setup-e2e';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import * as fs from 'fs';
import * as path from 'path';

describe('Country Packs (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    await cleanupDatabase();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /packs/:country/:region/active', () => {
    it('should return active pack with content and version', async () => {
      const packRepo = testDataSource.getRepository(CountryPackVersion);
      await packRepo.save({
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
              sourceUrl: 'https://www.canada.ca/en/employment-social-development/services/sin.html',
            },
          },
        },
        publishedAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .get('/packs/CA/NL/active')
        .expect(200);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('countryCode', 'CA');
      expect(response.body).toHaveProperty('region', 'NL');
      expect(response.body).toHaveProperty('version', 1);
      expect(response.body).toHaveProperty('content');
      expect(response.body).toHaveProperty('publishedAt');
      expect(response.body.content.items).toHaveProperty('apply_sin');
    });

    it('should return 404 for non-existent pack', async () => {
      await request(app.getHttpServer())
        .get('/packs/CA/XX/active')
        .expect(404);
    });

    it('should return only published pack, not draft', async () => {
      const packRepo = testDataSource.getRepository(CountryPackVersion);
      await packRepo.save({
        countryCode: 'CA',
        region: 'NL',
        version: 1,
        status: 'draft',
        content: { items: {} },
      });
      await packRepo.save({
        countryCode: 'CA',
        region: 'NL',
        version: 2,
        status: 'published',
        content: { items: { test: { title: 'Test' } } },
        publishedAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .get('/packs/CA/NL/active')
        .expect(200);

      expect(response.body.version).toBe(2);
    });
  });

  describe('Pack publishing (CLI)', () => {
    const validPack = {
      countryCode: 'CA',
      region: 'NL',
      version: 3,
      items: {
        apply_sin: {
          title: 'Apply for SIN',
          summary: 'Get your Social Insurance Number',
          steps: ['Gather documents', 'Visit Service Canada'],
          documents: [{ key: 'passport', title: 'Passport', required: true }],
          sourceUrl: 'https://www.canada.ca/en/employment-social-development/services/sin.html',
        },
      },
    };

    const invalidPack = {
      countryCode: 'CA',
      region: 'NL',
      version: 4,
      items: {
        apply_sin: {
          title: 'Apply for SIN',
          summary: 'Get your Social Insurance Number',
          steps: ['Gather documents'],
          documents: [],
        },
      },
    };

    const nonOfficialPack = {
      countryCode: 'CA',
      region: 'NL',
      version: 5,
      items: {
        apply_sin: {
          title: 'Apply for SIN',
          summary: 'Get your Social Insurance Number',
          steps: ['Gather documents', 'Visit Service Canada'],
          documents: [{ key: 'passport', title: 'Passport', required: true }],
          sourceUrl: 'https://example.com/fake-source',
        },
      },
    };

    beforeEach(() => {
      fs.writeFileSync('/tmp/valid-pack.json', JSON.stringify(validPack, null, 2));
      fs.writeFileSync('/tmp/invalid-pack.json', JSON.stringify(invalidPack, null, 2));
      fs.writeFileSync('/tmp/non-official-pack.json', JSON.stringify(nonOfficialPack, null, 2));
    });

    it('should publish valid pack', async () => {
      const { execSync } = require('child_process');
      execSync('npm run publish:pack -- /tmp/valid-pack.json', {
        cwd: '/home/giress/Desktop/SettleIn/settlein-serveer/apps/api',
        stdio: 'inherit',
      });

      const packRepo = testDataSource.getRepository(CountryPackVersion);
      const pack = await packRepo.findOne({
        where: { countryCode: 'CA', region: 'NL', status: 'published' },
        order: { version: 'DESC' },
      });

      expect(pack).toBeDefined();
      expect(pack!.version).toBe(3);
      expect(pack!.content).toEqual(validPack);
    });

    it('should reject invalid pack', async () => {
      const { execSync } = require('child_process');
      let error: any;
      try {
        execSync('npm run publish:pack -- /tmp/invalid-pack.json', {
          cwd: '/home/giress/Desktop/SettleIn/settlein-serveer/apps/api',
          stdio: 'pipe',
        });
      } catch (e) {
        error = e;
      }
      expect(error).toBeDefined();
      expect(error.status).not.toBe(0);
    });

    it('should reject non-official source_url', async () => {
      const { execSync } = require('child_process');
      let error: any;
      try {
        execSync('npm run publish:pack -- /tmp/non-official-pack.json', {
          cwd: '/home/giress/Desktop/SettleIn/settlein-serveer/apps/api',
          stdio: 'pipe',
        });
      } catch (e) {
        error = e;
      }
      expect(error).toBeDefined();
      expect(error.status).not.toBe(0);
    });
  });
});