import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '@modules/users/entities/user.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { NotificationDevice } from './entities/notification-device.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, TimelineItem, NotificationDevice, NotificationDelivery])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}