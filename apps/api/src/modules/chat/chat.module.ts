import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatLog } from './entities/chat-log.entity';
import { User } from '@modules/users/entities/user.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { TimelineItem } from '@modules/timeline/entities/timeline-item.entity';
import { PackChunk } from '@modules/country-packs/entities/pack-chunk.entity';
import { KeywordRetriever } from './retrieval/keyword-retriever';
import { CountryPacksModule } from '@modules/country-packs/country-packs.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatLog, User, UserProfile, TimelineItem, PackChunk]),
    CountryPacksModule,
  ],
  controllers: [ChatController],
  providers: [ChatService, KeywordRetriever],
  exports: [ChatService],
})
export class ChatModule {}