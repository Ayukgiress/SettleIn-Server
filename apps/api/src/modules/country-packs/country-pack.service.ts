import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CountryPackVersion } from './entities/country-pack-version.entity';
import { ActivePackResponseDto } from './dto/active-pack-response.dto';

@Injectable()
export class CountryPackService {
  constructor(
    @InjectRepository(CountryPackVersion)
    private packRepository: Repository<CountryPackVersion>,
  ) {}

  async getActivePack(countryCode: string, region: string): Promise<CountryPackVersion | null> {
    const pack = await this.packRepository.findOne({
      where: {
        countryCode: countryCode.toUpperCase(),
        region,
        status: 'published',
      },
      order: { version: 'DESC' },
    });

    return pack;
  }

  async getActivePackOrThrow(countryCode: string, region: string): Promise<ActivePackResponseDto> {
    const pack = await this.getActivePack(countryCode, region);

    if (!pack) {
      throw new NotFoundException({
        code: 'PACK_NOT_FOUND',
        message: `No active pack for ${countryCode}/${region}`,
      });
    }

    const dto = new ActivePackResponseDto();
    dto.id = pack.id;
    dto.countryCode = pack.countryCode;
    dto.region = pack.region;
    dto.version = pack.version;
    dto.content = pack.content;
    dto.publishedAt = pack.publishedAt!;
    return dto;
  }

  async getPackById(id: string): Promise<CountryPackVersion | null> {
    return this.packRepository.findOne({ where: { id } });
  }
}