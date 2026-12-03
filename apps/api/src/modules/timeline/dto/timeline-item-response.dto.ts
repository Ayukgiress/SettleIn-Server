import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, IsISO8601 } from 'class-validator';

export class TimelineItemResponseDto {
  @ApiProperty()
  itemKey: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  summary: string;

  @ApiProperty({ type: [String] })
  steps: string[];

  @ApiProperty({ type: [Object] })
  documents: Array<{ key: string; title: string; required: boolean }>;

  @ApiProperty()
  dueDate: string;

  @ApiProperty()
  priority: number;

  @ApiProperty({ enum: ['not_started', 'in_progress', 'done'] })
  status: 'not_started' | 'in_progress' | 'done';

  @ApiProperty()
  isOverdue: boolean;

  @ApiProperty()
  clientUpdatedAt: string;
}