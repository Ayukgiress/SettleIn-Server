import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CommunityService } from './community.service';
import { CreateQuestionDto, VoteAnswerDto } from './dto/community.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { User } from '@modules/users/entities/user.entity';

@ApiTags('community')
@Controller('community')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @Get('questions')
  @ApiOperation({ summary: 'List community questions' })
  @ApiQuery({ name: 'tag', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  getQuestions(
    @CurrentUser() user: User,
    @Query('tag') tag?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
  ) {
    return this.communityService.getQuestions(user.id, { tag, search, page });
  }

  @Post('questions')
  @ApiOperation({ summary: 'Submit a new question' })
  createQuestion(@CurrentUser() user: User, @Body() dto: CreateQuestionDto) {
    return this.communityService.createQuestion(user.id, dto);
  }

  @Post('answers/:answerId/vote')
  @ApiOperation({ summary: 'Upvote or downvote an answer' })
  voteAnswer(
    @CurrentUser() user: User,
    @Param('answerId') answerId: string,
    @Body() dto: VoteAnswerDto,
  ) {
    return this.communityService.voteOnAnswer(user.id, answerId, dto);
  }
}
