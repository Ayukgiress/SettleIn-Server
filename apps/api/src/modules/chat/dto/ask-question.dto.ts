import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';

export class AskQuestionDto {
  @ApiProperty({ example: 'How do I apply for a SIN?' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  question: string;

  @ApiPropertyOptional({ example: 'additional context' })
  @IsOptional()
  @IsString()
  context?: string;
}