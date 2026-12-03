import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CountryPackService } from './country-pack.service';
import { ActivePackResponseDto } from './dto/active-pack-response.dto';
import { OptionalJwtAuthGuard } from '@common/guards/optional-jwt-auth.guard';

@ApiTags('country-packs')
@Controller('packs')
export class CountryPacksController {
  constructor(private readonly countryPackService: CountryPackService) {}

  @Get(':country/:region/active')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get active country pack for country/region' })
  @ApiParam({ name: 'country', example: 'CA' })
  @ApiParam({ name: 'region', example: 'NL' })
  @ApiResponse({ type: ActivePackResponseDto })
  async getActivePack(
    @Param('country') country: string,
    @Param('region') region: string,
  ): Promise<ActivePackResponseDto> {
    return this.countryPackService.getActivePackOrThrow(country, region);
  }
}