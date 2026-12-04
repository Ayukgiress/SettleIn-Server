import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { User } from '../modules/users/entities/user.entity';
import { UserProfile } from '../modules/users/entities/user-profile.entity';
import { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
import { ChatLog } from '../modules/chat/entities/chat-log.entity';
import { AnalyticsEvent } from '../modules/analytics/entities/analytics-event.entity';
import { CountryPackVersion } from '../modules/country-packs/entities/country-pack-version.entity';
import { PackChunk } from '../modules/country-packs/entities/pack-chunk.entity';
import { TimelineItem } from '../modules/timeline/entities/timeline-item.entity';
import { DocumentMark } from '../modules/timeline/entities/document-mark.entity';
import { DocumentAttachment } from '../modules/timeline/entities/document-attachment.entity';
import { NotificationDevice } from '../modules/notifications/entities/notification-device.entity';
import { NotificationDelivery } from '../modules/notifications/entities/notification-delivery.entity';

config();

const entities = [User, UserProfile, RefreshToken, ChatLog, AnalyticsEvent, CountryPackVersion, PackChunk, TimelineItem, DocumentMark, DocumentAttachment, NotificationDevice, NotificationDelivery];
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