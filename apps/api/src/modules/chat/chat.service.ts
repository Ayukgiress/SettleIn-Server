import {
  Injectable,
  NotFoundException,
  HttpException,
  HttpStatus,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { ChatLog } from './entities/chat-log.entity';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import { CountryPackService } from '@modules/country-packs/country-pack.service';
import { KeywordRetriever } from './retrieval/keyword-retriever';
import { LlmProvider } from './llm/llm-provider.interface';
import { MockLlmProvider } from './llm/mock-llm-provider';
import { OpenAiLlmProvider } from './llm/openai-llm-provider';
import { detectSensitiveIds } from './guardrails/sensitive-id.detector';
import { validateCitations, LlmOutput } from './guardrails/citation-validator';
import { buildSystemPrompt } from './prompt/prompt-builder';
import { AskQuestionDto } from './dto/ask-question.dto';
import { ChatResponseDto } from './dto/chat-response.dto';

@Injectable()
export class ChatService {
  private llmProvider: LlmProvider;
  private dailyUserCounts = new Map<string, { count: number; date: string }>();
  private globalDailySpend = { count: 0, date: '' };

  constructor(
    @InjectRepository(ChatLog)
    private chatLogRepository: Repository<ChatLog>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(UserProfile)
    private profileRepository: Repository<UserProfile>,
    @InjectRepository(TimelineItem)
    private timelineRepository: Repository<TimelineItem>,
    private countryPackService: CountryPackService,
    private keywordRetriever: KeywordRetriever,
    private configService: ConfigService,
  ) {
    this.initializeLlmProvider();
  }

  private initializeLlmProvider(): void {
    const providerType = this.configService.get<string>('LLM_PROVIDER') || 'mock';
    if (providerType === 'openai') {
      this.llmProvider = new OpenAiLlmProvider(this.configService);
    } else {
      this.llmProvider = new MockLlmProvider();
    }
  }

  async askQuestion(userId: string, dto: AskQuestionDto): Promise<ChatResponseDto> {
    this.checkRateLimits(userId);

    const detection = detectSensitiveIds(dto.question);
    const questionToUse = detection.redactedQuestion;

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const profile = await this.profileRepository.findOne({ where: { userId } });
    const activePack = await this.countryPackService.getActivePack('CA', 'NL');

    if (!activePack) {
      throw new NotFoundException({
        code: 'NO_ACTIVE_PACK',
        message: 'No active country pack available',
      });
    }

    const upcomingItems = await this.timelineRepository.find({
      where: { userId },
      order: { dueDate: 'ASC' },
      take: 10,
    });

    const retrievedChunks = await this.keywordRetriever.retrieve(
      questionToUse,
      user.language,
      activePack.id,
      5,
    );

    const systemPrompt = buildSystemPrompt(
      retrievedChunks,
      profile,
      upcomingItems,
      user.language,
    );

    const fullPrompt = `${systemPrompt}\n\nUSER QUESTION: ${questionToUse}`;

    const maxTokens = this.configService.get<number>('LLM_MAX_TOKENS') || 2000;
    const temperature = this.configService.get<number>('LLM_TEMPERATURE') || 0.3;

    let llmOutput: LlmOutput;
    try {
      const response = await this.llmProvider.generate(fullPrompt, maxTokens, temperature);
      llmOutput = JSON.parse(response);
    } catch (error) {
      throw new HttpException(
        {
          code: 'LLM_ERROR',
          message: 'Failed to generate response. Please try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const validation = validateCitations(llmOutput, retrievedChunks);

    let finalAnswer: string;
    let finalCitations: string[];
    let refused = false;

    if (!validation.valid) {
      refused = true;
      const topChunk = retrievedChunks[0];
      const officialLink = topChunk?.sourceUrl || 'https://www.canada.ca';
      const frenchLink = topChunk?.sourceUrl || 'https://www.canada.ca/fr';

      if (user.language === 'fr') {
        finalAnswer = `Je n'ai pas d'information vérifiée à ce sujet. Veuillez consulter le site officiel : ${frenchLink}`;
      } else {
        finalAnswer = `I do not have verified information on that. Please check the official site: ${officialLink}`;
      }

      if (detection.warning) {
        finalAnswer = `${detection.warning}\n\n${finalAnswer}`;
      }

      finalAnswer += '\n\nGeneral information only, not legal advice.';
      finalCitations = [];
    } else {
      finalAnswer = llmOutput.answer;
      finalCitations = llmOutput.citations;

      if (detection.warning) {
        finalAnswer = `${detection.warning}\n\n${finalAnswer}`;
      }

      if (!finalAnswer.includes('not legal advice')) {
        finalAnswer += '\n\nGeneral information only, not legal advice.';
      }
    }

    const chatLog = this.chatLogRepository.create({
      userId,
      question: detection.redactedQuestion,
      answer: finalAnswer,
      sources: retrievedChunks.map((c) => ({
        chunkKey: c.chunkKey,
        itemKey: c.itemKey,
        sourceUrl: c.sourceUrl,
      })),
      refused,
    });

    await this.chatLogRepository.save(chatLog);

    this.incrementCounters(userId);

    return {
      answer: finalAnswer,
      sources: retrievedChunks.map((c) => c.sourceUrl || c.chunkKey),
      fallback: refused,
    };
  }

  private checkRateLimits(userId: string): void {
    const today = new Date().toISOString().split('T')[0]!;
    const userLimit = this.configService.get<number>('CHAT_DAILY_LIMIT_PER_USER') || 50;
    const globalLimit = this.configService.get<number>('CHAT_GLOBAL_DAILY_SPEND_CAP_USD') || 100;

    const userCount = this.dailyUserCounts.get(userId);
    if (userCount && userCount.date === today && userCount.count >= userLimit) {
      throw new HttpException(
        {
          code: 'DAILY_LIMIT_EXCEEDED',
          message: `Daily question limit (${userLimit}) exceeded`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (this.globalDailySpend.date === today && this.globalDailySpend.count >= globalLimit) {
      throw new HttpException(
        {
          code: 'GLOBAL_DAILY_CAP_EXCEEDED',
          message: 'Global daily spend cap exceeded',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async getHistory(
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ messages: { id: string; role: string; text: string; sources: string[]; createdAt: Date }[]; nextCursor: string | null }> {
    const take = Math.min(limit, 100);
    const where: Record<string, unknown> = { userId };
    if (cursor) {
      where['createdAt'] = LessThan(new Date(cursor));
    }

    const logs = await this.chatLogRepository.find({
      where,
      order: { createdAt: 'DESC' },
      take: take + 1,
    });

    const hasMore = logs.length > take;
    const items = hasMore ? logs.slice(0, take) : logs;

    const messages = items.flatMap((log) => [
      { id: `${log.id}-q`, role: 'user', text: log.question, sources: [], createdAt: log.createdAt },
      {
        id: `${log.id}-a`,
        role: 'assistant',
        text: log.answer,
        sources: (log.sources as { sourceUrl?: string; chunkKey?: string }[]).map(
          (s) => s.sourceUrl || s.chunkKey || '',
        ),
        createdAt: log.createdAt,
      },
    ]);

    const nextCursor = hasMore ? items[items.length - 1]!.createdAt.toISOString() : null;
    return { messages, nextCursor };
  }

  private incrementCounters(userId: string): void {
    const today = new Date().toISOString().split('T')[0]!;

    const userCount = this.dailyUserCounts.get(userId);
    if (userCount && userCount.date === today) {
      userCount.count++;
    } else {
      this.dailyUserCounts.set(userId, { count: 1, date: today });
    }

    if (this.globalDailySpend.date === today) {
      this.globalDailySpend.count++;
    } else {
      this.globalDailySpend = { count: 1, date: today };
    }
  }
}