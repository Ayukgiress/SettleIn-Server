import { ApiProperty } from '@nestjs/swagger';
import { TimelineItemResponseDto } from './timeline-item-response.dto';

export class TimelineResponseDto {
  @ApiProperty({ type: [TimelineItemResponseDto] })
  items: TimelineItemResponseDto[];

  @ApiProperty()
  serverTime: string;
}