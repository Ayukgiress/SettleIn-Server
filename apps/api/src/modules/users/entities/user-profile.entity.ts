import {
  Entity,
  PrimaryColumn,
  Column,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('user_profiles')
export class UserProfile {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'destination_region', type: 'varchar' })
  destinationRegion: string;

  @Column({ type: 'varchar' })
  status: string;

  @Column({ name: 'arrival_date', type: 'date' })
  arrivalDate: Date;

  @Column({ name: 'permit_type', type: 'varchar' })
  permitType: string;

  @Column({ name: 'job_start_date', type: 'date', nullable: true })
  jobStartDate: Date | null;

  @Column({ name: 'origin_country', type: 'varchar', length: 2, nullable: true })
  originCountry: string | null;

  @Column({ name: 'education_level', type: 'varchar', nullable: true })
  educationLevel: string | null;

  @OneToOne(() => User, (user) => user.profile)
  @JoinColumn({ name: 'user_id' })
  user: User;
}