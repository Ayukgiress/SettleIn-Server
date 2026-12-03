import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsIn, IsOptional } from 'class-validator';

const ALLOWED_EVENTS = [
  'onboarding_completed',
  'item_completed',
  'chat_question_asked',
  'chat_refused',
] as const;

export class AnalyticsEventDto {
  @ApiProperty({ enum: ALLOWED_EVENTS })
  @IsString()
  @IsIn(ALLOWED_EVENTS)
  event: (typeof ALLOWED_EVENTS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ts?: string;
}