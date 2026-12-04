import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { CommunityAnswer } from './community-answer.entity';

@Entity('community_answer_votes')
export class AnswerVote {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @PrimaryColumn({ name: 'answer_id', type: 'uuid' })
  answerId: string;

  /** 1 = upvote, -1 = downvote */
  @Column({ type: 'smallint' })
  vote: 1 | -1;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => CommunityAnswer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'answer_id' })
  answer: CommunityAnswer;
}
