import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CountryPacksModule } from './modules/country-packs/country-packs.module';
import { TimelineModule } from './modules/timeline/timeline.module';
import { ChatModule } from './modules/chat/chat.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { CommunityModule } from './modules/community/community.module';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: { index: false },
    }),
    HealthModule,
    AuthModule,
    UsersModule,
    CountryPacksModule,
    TimelineModule,
    ChatModule,
    AnalyticsModule,
    NotificationsModule,
    CommunityModule,
  ],
})
export class AppModule {}