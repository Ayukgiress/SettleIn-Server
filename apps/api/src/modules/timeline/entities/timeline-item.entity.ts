import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CountryPackVersion } from '../../country-packs/entities/country-pack-version.entity';

@Entity('timeline_items')
@Unique(['userId', 'itemKey'])
export class TimelineItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'varchar' })
  userId: string;

  @Column({ name: 'pack_version_id', type: 'varchar' })
  packVersionId: string;

  @Column({ name: 'item_key', type: 'varchar' })
  itemKey: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate: Date;

  @Column({ name: 'status', type: 'varchar', default: 'not_started' })
  status: 'not_started' | 'in_progress' | 'done';

  @Column({ name: 'priority', type: 'int' })
  priority: number;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'client_updated_at', type: 'timestamptz', default: () => 'now()' })
  clientUpdatedAt: Date;

  @ManyToOne(() => User, (user) => user.timelineItems, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => CountryPackVersion, (pack) => pack.timelineItems)
  @JoinColumn({ name: 'pack_version_id' })
  packVersion: CountryPackVersion;
}