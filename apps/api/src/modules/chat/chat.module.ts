import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatLog } from './entities/chat-log.entity';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { PackChunk } from '@modules/country-packs/entities/pack-chunk.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import { KeywordRetriever } from './retrieval/keyword-retriever';
import { MockLlmProvider } from './llm/mock-llm-provider';
import { OpenAiLlmProvider } from './llm/openai-llm-provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChatLog,
      User,
      UserProfile,
      TimelineItem,
      PackChunk,
      CountryPackVersion,
    ]),
  ],
  controllers: [ChatController],
  providers: [
    ChatService,
    KeywordRetriever,
    MockLlmProvider,
    OpenAiLlmProvider,
    {
      provide: 'LLM_PROVIDER',
      useFactory: (
        mockProvider: MockLlmProvider,
        openaiProvider: OpenAiLlmProvider,
        configService: { get: (key: string) => string },
      ) => {
        const providerType = configService.get('LLM_PROVIDER') || 'mock';
        return providerType === 'openai' ? openaiProvider : mockProvider;
      },
      inject: [MockLlmProvider, OpenAiLlmProvider, 'CONFIG_SERVICE'],
    },
  ],
  exports: [ChatService],
})
export class ChatModule {}