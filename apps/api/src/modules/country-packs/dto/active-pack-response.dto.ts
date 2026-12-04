import { ApiProperty } from '@nestjs/swagger';

export class ActivePackResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  countryCode: string;

  @ApiProperty()
  region: string;

  @ApiProperty()
  version: number;

  @ApiProperty()
  content: Record<string, unknown>;

  @ApiProperty()
  publishedAt: Date;
}