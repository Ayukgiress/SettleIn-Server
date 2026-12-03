import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config({ path: '.env.test' });

export const testDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USERNAME || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'postgres',
  database: process.env.DATABASE_NAME || 'settlein_test',
  entities: ['src/modules/**/entities/*.entity.ts'],
  synchronize: false,
  logging: false,
});

beforeAll(async () => {
  await testDataSource.initialize();
  await testDataSource.synchronize(true);
});

afterAll(async () => {
  await testDataSource.destroy();
});

export const cleanupDatabase = async () => {
  const entities = testDataSource.entityMetadatas;
  for (const entity of entities) {
    const repository = testDataSource.getRepository(entity.name);
    await repository.clear();
  }
};