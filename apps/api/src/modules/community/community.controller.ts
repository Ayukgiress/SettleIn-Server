import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CommunityService } from './community.service';
import { CreateQuestionDto, VoteAnswerDto, CreateAnswerDto, VerifyAnswerDto } from './dto/community.dto';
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

  @Get('questions/:id')
  @ApiOperation({ summary: 'Get a single question with answers' })
  getQuestion(@CurrentUser() user: User, @Param('id') id: string) {
    return this.communityService.getQuestion(user.id, id);
  }

  @Post('questions/:id/answers')
  @ApiOperation({ summary: 'Post an answer to a question' })
  createAnswer(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: CreateAnswerDto,
  ) {
    return this.communityService.createAnswer(user.id, id, dto);
  }

  @Patch('answers/:id/verify')
  @ApiOperation({ summary: 'Mark an answer as verified (moderator/admin)' })
  verifyAnswer(@Param('id') id: string, @Body() dto: VerifyAnswerDto) {
    return this.communityService.verifyAnswer(id, dto);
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
