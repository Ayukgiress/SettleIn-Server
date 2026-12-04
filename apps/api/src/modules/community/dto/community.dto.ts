import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsArray, IsOptional, MaxLength, IsIn, MinLength, IsBoolean } from 'class-validator';

export class CreateQuestionDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  body?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class CreateAnswerDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body: string;
}

export class VerifyAnswerDto {
  @ApiProperty()
  @IsBoolean()
  isVerified: boolean;
}

export class VoteAnswerDto {
  @ApiProperty({ enum: [1, -1, 0] })
  @IsIn([1, -1, 0])
  vote: 1 | -1 | 0;
}
