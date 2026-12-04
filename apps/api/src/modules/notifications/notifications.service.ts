import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import { User } from '@modules/users/entities/user.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { NotificationDevice } from './entities/notification-device.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

interface PushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: string;
  data: Record<string, string>;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private scheduleTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(TimelineItem) private readonly timelineItems: Repository<TimelineItem>,
    @InjectRepository(NotificationDevice) private readonly devices: Repository<NotificationDevice>,
    @InjectRepository(NotificationDelivery) private readonly deliveries: Repository<NotificationDelivery>,
  ) {}

  onModuleInit(): void {
    // Run once at startup and then periodically; delivery keys make retries idempotent.
    void this.scheduleDueNotifications();
    this.scheduleTimer = setInterval(() => void this.scheduleDueNotifications(), 60_000);
    this.scheduleTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.scheduleTimer) clearInterval(this.scheduleTimer);
  }

  async registerDevice(userId: string, dto: RegisterDeviceDto): Promise<void> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');

    const existing = await this.devices.findOne({ where: [{ deviceId: dto.deviceId }, { token: dto.token }] });
    const device = existing ?? this.devices.create({
      userId,
      deviceId: dto.deviceId,
      token: dto.token,
      platform: dto.platform,
      active: true,
    });
    device.userId = userId;
    device.deviceId = dto.deviceId;
    device.token = dto.token;
    device.platform = dto.platform;
    device.active = true;
    await this.devices.save(device);
  }

  async unregisterDevice(userId: string, deviceId: string): Promise<void> {
    await this.devices.delete({ userId, deviceId });
  }

  async getPreferences(userId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');
    return {
      overdue: user.notifOverdue,
      dueSoon: user.notifDueSoon,
      announcements: user.notifAnnouncements,
    };
  }

  async updatePreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    const result = await this.users.update(
      { id: userId, deletedAt: IsNull() },
      {
        notifOverdue: dto.overdue,
        notifDueSoon: dto.dueSoon,
        notifAnnouncements: dto.announcements,
      },
    );
    if (!result.affected) throw new NotFoundException('User not found');
    return dto;
  }

  /** Called by trusted backend workflows to deliver an announcement to opted-in users. */
  async sendAnnouncement(title: string, body: string, data: Record<string, string> = {}): Promise<void> {
    const users = await this.users.find({ where: { notifAnnouncements: true } });
    for (const user of users) {
      const devices = await this.devices.findBy({ userId: user.id, active: true });
      await this.sendToDevices(devices, {
        title,
        body,
        data: { ...data, type: 'announcement' },
      });
    }
  }

  private async scheduleDueNotifications(): Promise<void> {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const weekEnd = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
      const items = await this.timelineItems.find({
        where: { status: Not('done'), dueDate: LessThanOrEqual(new Date(`${weekEnd}T00:00:00.000Z`)) },
        relations: ['user'],
      });

      for (const item of items) {
        const dueDate = this.dateString(item.dueDate);
        const daysUntilDue = Math.round(
          (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
        );
        const user = item.user;
        if (!user || user.deletedAt) continue;

        // Local reminders already cover 7, 3, and 1 day before the due date;
        // the server adds a due-today reminder without duplicating those alerts.
        if (user.notifDueSoon && daysUntilDue === 0) {
          await this.deliverOnce(
            `due-today:${user.id}:${item.itemKey}:${dueDate}`,
            user.id,
            'A checklist item is due today',
            'Open SettleIn to review your checklist item.',
            { type: 'dueSoon', itemKey: item.itemKey },
          );
        } else if (user.notifOverdue && daysUntilDue < 0) {
          await this.deliverOnce(
            `overdue:${user.id}:${item.itemKey}:${dueDate}`,
            user.id,
            'A checklist item is overdue',
            'Open SettleIn to review your overdue item.',
            { type: 'overdue', itemKey: item.itemKey },
          );
        }
      }
    } catch (error) {
      this.logger.error('Scheduled notification pass failed', error);
    }
  }

  private async deliverOnce(
    deliveryKey: string,
    userId: string,
    title: string,
    body: string,
    data: Record<string, string>,
  ): Promise<void> {
    const devices = await this.devices.findBy({ userId, active: true });
    if (!devices.length) return;

    const claim = await this.deliveries
      .createQueryBuilder()
      .insert()
      .values({ deliveryKey })
      .orIgnore()
      .returning('delivery_key')
      .execute();
    if (!claim.raw?.length) return;

    try {
      await this.sendToDevices(devices, { title, body, data });
    } catch (error) {
      await this.deliveries.delete({ deliveryKey });
      throw error;
    }
  }

  private async sendToDevices(
    devices: NotificationDevice[],
    content: Omit<PushMessage, 'to' | 'sound' | 'channelId'>,
  ): Promise<void> {
    const messages = devices.map((device) => ({
      to: device.token,
      ...content,
      sound: 'default' as const,
      channelId: 'default',
    }));
    for (let offset = 0; offset < messages.length; offset += 100) {
      const batch = messages.slice(offset, offset + 100);
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      });
      if (!response.ok) throw new Error(`Expo push gateway returned ${response.status}`);
      const result = (await response.json()) as {
        data?: Array<{ status?: string; details?: { error?: string } }>;
      };
      for (let index = 0; index < (result.data ?? []).length; index += 1) {
        const ticket = result.data?.[index];
        const message = batch[index];
        if (ticket?.details?.error === 'DeviceNotRegistered' && message) {
          await this.devices.update({ token: message.to }, { active: false });
        }
      }
    }
  }

  private dateString(value: Date | string): string {
    return value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
  }
}