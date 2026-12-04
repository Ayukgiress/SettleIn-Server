import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommunityController } from './community.controller';
import { CommunityService } from './community.service';
import { CommunityQuestion } from './entities/community-question.entity';
import { CommunityAnswer } from './entities/community-answer.entity';
import { AnswerVote } from './entities/answer-vote.entity';
import { User } from '@modules/users/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CommunityQuestion, CommunityAnswer, AnswerVote, User])],
  controllers: [CommunityController],
  providers: [CommunityService],
})
export class CommunityModule {}
