import 'reflect-metadata';
import { config } from 'dotenv';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Client } from 'pg';

config();

const packPath = process.argv[2];
if (!packPath) {
  console.error('Usage: npx ts-node src/scripts/seed-pack.ts <path-to-pack.json>');
  process.exit(1);
}

const pack = JSON.parse(fs.readFileSync(path.resolve(packPath), 'utf-8'));

async function seed() {
  const client = new Client({
    host: process.env.DATABASE_HOST,
    port: parseInt(process.env.DATABASE_PORT || '5432'),
    user: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    ssl: process.env.DATABASE_HOST?.includes('neon.tech') ? { rejectUnauthorized: true } : false,
  });

  await client.connect();

  const countryCode = (pack.country || pack.countryCode || 'CA').toUpperCase();
  const region = pack.region;
  const version = parseInt(String(pack.version).replace(/\D.*/, '')) || 1;

  await client.query(
    `UPDATE country_pack_versions SET status = 'draft' WHERE country_code = $1 AND region = $2 AND status = 'published'`,
    [countryCode, region],
  );

  const packVersionId = crypto.randomUUID();
  await client.query(
    `INSERT INTO country_pack_versions (id, country_code, region, version, status, content, published_at)
     VALUES ($1, $2, $3, $4, 'published', $5, now())`,
    [packVersionId, countryCode, region, version, JSON.stringify(pack)],
  );

  const items: any[] = Array.isArray(pack.items) ? pack.items : Object.entries(pack.items).map(([key, val]: any) => ({ key, ...val }));

  for (const item of items) {
    for (const lang of ['en', 'fr']) {
      const titleText = typeof item.title === 'object' ? (item.title[lang] || item.title['en'] || '') : (item.title || '');
      const stepsText = (item.steps || []).map((s: any) => typeof s === 'object' ? (s[lang] || s['en'] || '') : s).join(' ');
      const text = [titleText, stepsText].filter(Boolean).join(' ');
      const chunkId = crypto.randomUUID();
      await client.query(
        `INSERT INTO pack_chunks (id, pack_version_id, item_key, language, text, search_vector)
         VALUES ($1, $2, $3, $4, $5, to_tsvector('english', $6))`,
        [chunkId, packVersionId, item.key, lang, text, text.toLowerCase()],
      );
    }
  }

  console.log(`✅ Seeded ${countryCode}/${region} v${version} — pack id: ${packVersionId}`);
  await client.end();
}

seed().catch((err) => { console.error(err); process.exit(1); });
