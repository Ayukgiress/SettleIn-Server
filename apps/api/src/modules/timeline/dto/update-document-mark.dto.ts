import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn } from 'class-validator';

export class UpdateDocumentMarkDto {
  @ApiProperty({ enum: ['have', 'need'] })
  @IsString()
  @IsIn(['have', 'need'])
  state: 'have' | 'need';

  @ApiProperty()
  clientUpdatedAt: string;
}