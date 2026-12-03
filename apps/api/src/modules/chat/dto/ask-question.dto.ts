import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';

export class AskQuestionDto {
  @ApiProperty({ example: 'How do I apply for a SIN?' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  question: string;
}