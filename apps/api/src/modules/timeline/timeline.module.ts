import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { TimelineController } from './timeline.controller';
import { TimelineService } from './timeline.service';
import { TimelineItem } from './entities/timeline-item.entity';
import { DocumentMark } from './entities/document-mark.entity';
import { DocumentAttachment } from './entities/document-attachment.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([TimelineItem, DocumentMark, DocumentAttachment, CountryPackVersion]),
    MulterModule.register({
      storage: diskStorage({
        destination: (_req, _file, cb) => cb(null, join(process.cwd(), 'uploads')),
        filename: (_req, file, cb) =>
          cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${extname(file.originalname)}`),
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
      fileFilter: (_req, file, cb) =>
        file.mimetype.startsWith('image/')
          ? cb(null, true)
          : cb(new Error('Only image files are allowed'), false),
    }),
  ],
  controllers: [TimelineController],
  providers: [TimelineService],
  exports: [TimelineService],
})
export class TimelineModule {}