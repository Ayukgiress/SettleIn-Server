import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, IsISO8601 } from 'class-validator';

export class PatchTimelineItemDto {
  @ApiProperty({ enum: ['not_started', 'in_progress', 'done'] })
  @IsString()
  @IsIn(['not_started', 'in_progress', 'done'])
  status: 'not_started' | 'in_progress' | 'done';

  @ApiProperty()
  @IsISO8601()
  clientUpdatedAt: string;
}