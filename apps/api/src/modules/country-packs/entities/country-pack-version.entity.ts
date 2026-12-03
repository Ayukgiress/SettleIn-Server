import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { TimelineItem } from '../../timeline/entities/timeline-item.entity';
import { PackChunk } from './pack-chunk.entity';

@Entity('country_pack_versions')
export class CountryPackVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'country_code', length: 2 })
  countryCode: string;

  @Column({ name: 'region' })
  region: string;

  @Column({ name: 'version', type: 'int' })
  version: number;

  @Column({ name: 'status', default: 'draft' })
  status: 'draft' | 'published';

  @Column({ type: 'jsonb' })
  content: Record<string, unknown>;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => TimelineItem, (item) => item.packVersion)
  timelineItems: TimelineItem[];

  @OneToMany(() => PackChunk, (chunk) => chunk.packVersion, { cascade: true })
  chunks: PackChunk[];
}