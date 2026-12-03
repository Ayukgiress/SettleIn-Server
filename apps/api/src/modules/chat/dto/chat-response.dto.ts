import { ApiProperty } from '@nestjs/swagger';

export class ChatResponseDto {
  @ApiProperty()
  answer: string;

  @ApiProperty({ type: [String] })
  citations: string[];

  @ApiProperty()
  disclaimer: string;
}