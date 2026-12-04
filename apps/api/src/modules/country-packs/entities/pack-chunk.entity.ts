import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { CountryPackVersion } from './country-pack-version.entity';

@Entity('pack_chunks')
@Index(['packVersionId', 'itemKey', 'language'])
export class PackChunk {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'pack_version_id', type: 'varchar' })
  packVersionId: string;

  @Column({ name: 'item_key', type: 'varchar' })
  itemKey: string;

  @Column({ name: 'language', type: 'varchar', length: 5 })
  language: string;

  @Column({ name: 'text', type: 'text' })
  text: string;

  @Column({ name: 'embedding', type: 'vector', nullable: true })
  embedding: number[] | null;

  @Column({ name: 'search_vector', type: 'tsvector' })
  searchVector: string;

  @ManyToOne(() => CountryPackVersion, (pack) => pack.chunks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pack_version_id' })
  packVersion: CountryPackVersion;
}