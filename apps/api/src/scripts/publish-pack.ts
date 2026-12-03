import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { config } from 'dotenv';

config();

interface PackContent {
  version: number;
  countryCode: string;
  region: string;
  items: Record<string, PackItem>;
}

interface PackItem {
  title: string;
  summary: string;
  steps: string[];
  documents: Array<{ key: string; title: string; required: boolean }>;
  cost?: string;
  where?: string;
  source?: string;
  verifiedDate?: string;
  sourceUrl?: string;
}

const DATA_SOURCE = new DataSource({
  type: 'postgres',
  host: process.env['DATABASE_HOST'] || 'localhost',
  port: parseInt(process.env['DATABASE_PORT'] || '5432', 10),
  username: process.env['DATABASE_USERNAME'] || 'postgres',
  password: process.env['DATABASE_PASSWORD'] || 'postgres',
  database: process.env['DATABASE_NAME'] || 'settlein',
  entities: [__dirname + '/../modules/**/entities/*.entity{.ts,.js}'],
  synchronize: false,
  logging: true,
});

const OFFICIAL_HOSTS = (process.env['OFFICIAL_SOURCE_HOSTS'] || 'gov.nl.ca,canada.ca,immigration.ca,ircc.gc.ca')
  .split(',')
  .map((h) => h.trim());

function validatePack(pack: PackContent): void {
  if (!pack.countryCode || !pack.region || !pack.version) {
    throw new Error('Missing required fields: countryCode, region, version');
  }

  if (!pack.items || Object.keys(pack.items).length === 0) {
    throw new Error('Pack must contain at least one item');
  }

  for (const [key, item] of Object.entries(pack.items)) {
    if (!item.title || !item.summary || !item.steps || !item.documents) {
      throw new Error(`Item ${key} missing required fields`);
    }

    if (item.sourceUrl) {
      try {
        const url = new URL(item.sourceUrl);
        const host = url.hostname.replace('www.', '');
        const allowed = OFFICIAL_HOSTS.some((allowedHost) => host === allowedHost || host.endsWith(`.${allowedHost}`));
        if (!allowed) {
          throw new Error(`Item ${key}: source_url host "${host}" is not in official allowlist`);
        }
      } catch (e) {
        if (e instanceof Error && e.message.includes('allowlist')) {
          throw e;
        }
        throw new Error(`Item ${key}: invalid source_url`);
      }
    }
  }
}

function buildChunks(pack: PackContent): Array<{
  packVersionId: string;
  itemKey: string;
  language: string;
  text: string;
  searchVector: string;
}> {
  const chunks: Array<{
    packVersionId: string;
    itemKey: string;
    language: string;
    text: string;
    searchVector: string;
  }> = [];

  for (const [itemKey, item] of Object.entries(pack.items)) {
    for (const lang of ['en', 'fr']) {
      const textParts = [
        item.title,
        item.summary,
        ...item.steps,
        ...item.documents.map((d) => d.title),
        item.cost || '',
        item.where || '',
        item.source || '',
        item.verifiedDate || '',
      ].filter(Boolean);

      const text = textParts.join(' ');
      const searchVector = text.toLowerCase();

      chunks.push({
        packVersionId: '', // Will be set later
        itemKey,
        language: lang,
        text,
        searchVector,
      });
    }
  }

  return chunks;
}

async function publishPack(packPath: string): Promise<void> {
  await DATA_SOURCE.initialize();

  const packContent = JSON.parse(fs.readFileSync(packPath, 'utf-8')) as PackContent;

  console.log('Validating pack...');
  validatePack(packContent);
  console.log('Pack validation passed');

  console.log('Checking official source URLs...');
  // Already validated in validatePack

  const queryRunner = DATA_SOURCE.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    console.log('Unpublishing old version...');
    await queryRunner.manager.query(
      `UPDATE country_pack_versions SET status = 'draft' WHERE country_code = $1 AND region = $2 AND status = 'published'`,
      [packContent.countryCode.toUpperCase(), packContent.region],
    );

    console.log('Inserting new pack version...');
    const packVersionId = crypto.randomUUID();
    await queryRunner.manager.query(
      `INSERT INTO country_pack_versions (id, country_code, region, version, status, content, published_at)
       VALUES ($1, $2, $3, $4, 'published', $5, now())`,
      [
        packVersionId,
        packContent.countryCode.toUpperCase(),
        packContent.region,
        packContent.version,
        JSON.stringify(packContent),
      ],
    );

    console.log('Rebuilding pack_chunks...');
    await queryRunner.manager.query(
      `DELETE FROM pack_chunks WHERE pack_version_id = $1`,
      [packVersionId],
    );

    const chunks = buildChunks(packContent);
    for (const chunk of chunks) {
      chunk.packVersionId = packVersionId;
      const chunkId = crypto.randomUUID();
      await queryRunner.manager.query(
        `INSERT INTO pack_chunks (id, pack_version_id, item_key, language, text, search_vector)
         VALUES ($1, $2, $3, $4, $5, to_tsvector('english', $6))`,
        [chunkId, chunk.packVersionId, chunk.itemKey, chunk.language, chunk.text, chunk.searchVector],
      );
    }

    await queryRunner.commitTransaction();
    console.log(`✅ Pack published successfully: ${packContent.countryCode}/${packContent.region} v${packContent.version}`);
    console.log(`Pack Version ID: ${packVersionId}`);
  } catch (error) {
    await queryRunner.rollbackTransaction();
    console.error('❌ Failed to publish pack:', error);
    throw error;
  } finally {
    await queryRunner.release();
    await DATA_SOURCE.destroy();
  }
}

const packPath = process.argv[2];
if (!packPath) {
  console.error('Usage: npx ts-node src/scripts/publish-pack.ts <path-to-pack.json>');
  process.exit(1);
}

const fullPath = path.resolve(packPath);
if (!fs.existsSync(fullPath)) {
  console.error(`File not found: ${fullPath}`);
  process.exit(1);
}

publishPack(fullPath).catch((err) => {
  console.error(err);
  process.exit(1);
});