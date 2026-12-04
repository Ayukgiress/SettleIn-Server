import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('notification_deliveries')
export class NotificationDelivery {
  @PrimaryColumn({ name: 'delivery_key', type: 'varchar', length: 255 })
  deliveryKey: string;

  @Column({ name: 'sent_at', type: 'timestamptz', default: () => 'now()' })
  sentAt: Date;
}