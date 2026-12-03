import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';

config();

const entities = [__dirname + '/../modules/**/entities/*.entity{.ts,.js}'];
const migrations = [__dirname + '/migrations/*{.ts,.js}'];

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DATABASE_HOST,
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  ssl: process.env.DATABASE_HOST?.includes('neon.tech') ? { rejectUnauthorized: true } : false,
  entities,
  migrations,
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  migrationsRun: false,
};

export const AppDataSource = new DataSource(dataSourceOptions);