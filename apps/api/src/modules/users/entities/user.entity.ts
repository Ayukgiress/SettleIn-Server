import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  OneToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { UserProfile } from './user-profile.entity';
import { TimelineItem } from '../../timeline/entities/timeline-item.entity';
import { DocumentMark } from '../../timeline/entities/document-mark.entity';
import { ChatLog } from '../../chat/entities/chat-log.entity';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';
import { AnalyticsEvent } from '../../analytics/entities/analytics-event.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar' })
  passwordHash: string;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ name: 'notif_overdue', type: 'boolean', default: true })
  notifOverdue: boolean;

  @Column({ name: 'notif_due_soon', type: 'boolean', default: true })
  notifDueSoon: boolean;

  @Column({ name: 'notif_announcements', type: 'boolean', default: true })
  notifAnnouncements: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @OneToOne(() => UserProfile, (profile) => profile.user, { cascade: true })
  profile: UserProfile;

  @OneToMany(() => TimelineItem, (item) => item.user, { cascade: true })
  timelineItems: TimelineItem[];

  @OneToMany(() => DocumentMark, (mark) => mark.user, { cascade: true })
  documentMarks: DocumentMark[];

  @OneToMany(() => ChatLog, (log) => log.user, { cascade: true })
  chatLogs: ChatLog[];

  @OneToMany(() => RefreshToken, (token) => token.user, { cascade: true })
  refreshTokens: RefreshToken[];

  @OneToMany(() => AnalyticsEvent, (event) => event.user)
  analyticsEvents: AnalyticsEvent[];
}