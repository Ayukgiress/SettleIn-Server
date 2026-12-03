import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('document_marks')
export class DocumentMark {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @PrimaryColumn({ name: 'item_key' })
  itemKey: string;

  @PrimaryColumn({ name: 'document_key' })
  documentKey: string;

  @Column({ name: 'state', default: 'need' })
  state: 'have' | 'need';

  @Column({ name: 'client_updated_at', type: 'timestamptz', default: () => 'now()' })
  clientUpdatedAt: Date;

  @ManyToOne(() => User, (user) => user.documentMarks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}