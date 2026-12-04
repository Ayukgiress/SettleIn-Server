import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, IsISO8601, ValidateNested, IsArray, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { TimelineItemResponseDto } from './timeline-item-response.dto';

export class SyncTimelineChangeDto {
  @ApiProperty()
  @IsString()
  itemKey: string;

  @ApiProperty({ enum: ['not_started', 'in_progress', 'done'] })
  @IsString()
  @IsIn(['not_started', 'in_progress', 'done'])
  status: 'not_started' | 'in_progress' | 'done';

  @ApiProperty()
  @IsISO8601()
  clientUpdatedAt: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  deviceId?: string;
}

export class SyncDocumentChangeDto {
  @ApiProperty()
  @IsString()
  itemKey: string;

  @ApiProperty()
  @IsString()
  documentKey: string;

  @ApiProperty({ enum: ['have', 'need'] })
  @IsString()
  @IsIn(['have', 'need'])
  state: 'have' | 'need';

  @ApiProperty()
  @IsISO8601()
  clientUpdatedAt: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  deviceId?: string;
}

export class SyncRequestDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({ type: [SyncTimelineChangeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncTimelineChangeDto)
  changes: SyncTimelineChangeDto[];

  @ApiProperty({ type: [SyncDocumentChangeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncDocumentChangeDto)
  documents: SyncDocumentChangeDto[];
}

export class SyncResponseDto {
  @ApiProperty({ type: [TimelineItemResponseDto] })
  timeline: TimelineItemResponseDto[];

  @ApiProperty({ type: [Object] })
  documents: Array<{
    itemKey: string;
    documentKey: string;
    state: 'have' | 'need';
    clientUpdatedAt: string;
  }>;

  @ApiProperty()
  serverTime: string;
}