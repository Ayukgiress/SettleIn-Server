import { ApiProperty } from '@nestjs/swagger';

export class ChatResponseDto {
  @ApiProperty()
  answer: string;

  @ApiProperty({ type: [String] })
  sources: string[];

  @ApiProperty()
  fallback: boolean;
}