import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsIn, IsOptional, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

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
  eventName: (typeof ALLOWED_EVENTS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => Object)
  props?: Record<string, unknown>;
}