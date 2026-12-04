import { IsBoolean } from 'class-validator';

export class UpdateNotificationPreferencesDto {
  @IsBoolean()
  overdue: boolean;

  @IsBoolean()
  dueSoon: boolean;

  @IsBoolean()
  announcements: boolean;
}