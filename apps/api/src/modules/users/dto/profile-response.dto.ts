import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserProfile } from '../entities/user-profile.entity';

export class ProfileResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  language: string;

  @ApiProperty()
  destinationRegion: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  arrivalDate: Date;

  @ApiProperty()
  permitType: string;

  @ApiPropertyOptional()
  jobStartDate?: Date;

  @ApiPropertyOptional()
  originCountry?: string;

  @ApiPropertyOptional()
  educationLevel?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  notificationPreferences: { overdue: boolean; dueSoon: boolean; announcements: boolean };

  static fromUserAndProfile(user: { id: string; email: string; language: string; notifOverdue: boolean; notifDueSoon: boolean; notifAnnouncements: boolean }, profile: UserProfile): ProfileResponseDto {
    const dto = new ProfileResponseDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.language = user.language;
    dto.destinationRegion = profile.destinationRegion;
    dto.status = profile.status;
    dto.arrivalDate = profile.arrivalDate;
    dto.permitType = profile.permitType;
    dto.jobStartDate = profile.jobStartDate || undefined;
    dto.originCountry = profile.originCountry || undefined;
    dto.educationLevel = profile.educationLevel || undefined;
    dto.createdAt = profile.user?.createdAt || new Date();
    dto.notificationPreferences = {
      overdue: user.notifOverdue,
      dueSoon: user.notifDueSoon,
      announcements: user.notifAnnouncements,
    };
    return dto;
  }
}