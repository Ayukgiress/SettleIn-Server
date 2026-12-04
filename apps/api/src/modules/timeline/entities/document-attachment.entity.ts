import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('document_attachments')
export class DocumentAttachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'item_key' })
  itemKey: string;

  @Column({ name: 'doc_key' })
  docKey: string;

  /** Relative path stored on disk: uploads/<userId>/<itemKey>/<docKey>/<filename> */
  @Column({ name: 'file_path' })
  filePath: string;

  @Column({ name: 'mime_type', default: 'image/jpeg' })
  mimeType: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
