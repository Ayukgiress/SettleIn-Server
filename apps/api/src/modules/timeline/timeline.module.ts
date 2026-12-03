import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TimelineController } from './timeline.controller';
import { TimelineService } from './timeline.service';
import { TimelineItem } from './entities/timeline-item.entity';
import { DocumentMark } from './entities/document-mark.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TimelineItem, DocumentMark, CountryPackVersion])],
  controllers: [TimelineController],
  providers: [TimelineService],
  exports: [TimelineService],
})
export class TimelineModule {}