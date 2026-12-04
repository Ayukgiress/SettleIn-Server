import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { AskQuestionDto } from './dto/ask-question.dto';
import { ChatResponseDto } from './dto/chat-response.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { User } from '@modules/users/entities/user.entity';

@ApiTags('chat')
@Controller('chat')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('ask')
  @ApiOperation({ summary: 'Ask SettleIn a question' })
  @ApiResponse({ type: ChatResponseDto })
  async ask(
    @CurrentUser() user: User,
    @Body() dto: AskQuestionDto,
  ): Promise<ChatResponseDto> {
    return this.chatService.askQuestion(user.id, dto);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get chat history for the authenticated user' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  async getHistory(
    @CurrentUser() user: User,
    @Query('limit') limit = 50,
    @Query('cursor') cursor?: string,
  ) {
    return this.chatService.getHistory(user.id, Number(limit), cursor);
  }
}