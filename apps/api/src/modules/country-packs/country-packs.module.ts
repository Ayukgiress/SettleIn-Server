import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CountryPacksController } from './country-packs.controller';
import { CountryPackService } from './country-pack.service';
import { CountryPackVersion } from './entities/country-pack-version.entity';
import { PackChunk } from './entities/pack-chunk.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CountryPackVersion, PackChunk])],
  controllers: [CountryPacksController],
  providers: [CountryPackService],
  exports: [CountryPackService],
})
export class CountryPacksModule {}