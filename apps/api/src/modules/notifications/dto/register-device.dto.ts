import { IsIn, IsString, MaxLength } from 'class-validator';

export class RegisterDeviceDto {
  @IsString()
  @MaxLength(512)
  token: string;

  @IsString()
  @MaxLength(128)
  deviceId: string;

  @IsIn(['ios', 'android'])
  platform: 'ios' | 'android';
}