import { ApiProperty } from '@nestjs/swagger';
import { TimelineItemResponseDto } from './timeline-item-response.dto';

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