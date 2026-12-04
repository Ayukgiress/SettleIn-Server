import { IsString, IsDateString, IsOptional, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
  @ApiProperty({ example: 'NL' })
  @IsString()
  @MaxLength(100)
  destinationRegion: string;

  @ApiProperty({ example: 'worker', enum: ['worker', 'student', 'visitor', 'resident'] })
  @IsString()
  @IsIn(['worker', 'student', 'visitor', 'resident'])
  status: string;

  @ApiProperty({ example: '2024-06-15' })
  @IsDateString()
  arrivalDate: string;

  @ApiProperty({ example: 'work_permit', enum: ['work_permit', 'study_permit', 'visitor_record', 'pr_card'] })
  @IsString()
  @IsIn(['work_permit', 'study_permit', 'visitor_record', 'pr_card'])
  permitType: string;

  @ApiPropertyOptional({ example: '2024-09-01' })
  @IsOptional()
  @IsDateString()
  jobStartDate?: string;

  @ApiPropertyOptional({ example: 'PH' })
  @IsOptional()
  @IsString()
  @MaxLength(2)
  originCountry?: string;

  @ApiPropertyOptional({ example: 'bachelor', enum: ['high_school', 'bachelor', 'master', 'phd'] })
  @IsOptional()
  @IsString()
  @IsIn(['high_school', 'bachelor', 'master', 'phd'])
  educationLevel?: string;
}