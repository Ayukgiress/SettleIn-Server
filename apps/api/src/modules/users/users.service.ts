import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { UserProfile } from './entities/user-profile.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileResponseDto } from './dto/profile-response.dto';
import { TimelineService } from '@modules/timeline/timeline.service';
import { CountryPackService } from '@modules/country-packs/country-pack.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(UserProfile)
    private profileRepository: Repository<UserProfile>,
    private timelineService: TimelineService,
    private countryPackService: CountryPackService,
  ) {}

  async getProfile(userId: string): Promise<ProfileResponseDto> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['profile'],
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    if (!user.profile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Profile not completed',
      });
    }

    return ProfileResponseDto.fromUserAndProfile(user, user.profile);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileResponseDto> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['profile'],
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const activePack = await this.countryPackService.getActivePack(
      'CA',
      dto.destinationRegion,
    );

    if (!activePack) {
      throw new NotFoundException({
        code: 'NO_ACTIVE_PACK',
        message: `No active country pack for CA/${dto.destinationRegion}`,
      });
    }

    const profileData = {
      userId: user.id,
      destinationRegion: dto.destinationRegion,
      status: dto.status,
      arrivalDate: new Date(dto.arrivalDate),
      permitType: dto.permitType,
      jobStartDate: dto.jobStartDate ? new Date(dto.jobStartDate) : null,
      originCountry: dto.originCountry || null,
      educationLevel: dto.educationLevel || null,
    };

    if (user.profile) {
      await this.profileRepository.update({ userId: user.id }, profileData);
    } else {
      const profile = this.profileRepository.create(profileData);
      await this.profileRepository.save(profile);
      user.profile = profile;
    }

    await this.timelineService.regenerateTimeline(user.id, activePack.id);

    const updatedUser = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['profile'],
    });

    return ProfileResponseDto.fromUserAndProfile(updatedUser!, updatedUser!.profile!);
  }

  async deleteUser(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    await this.userRepository.softDelete(userId);
  }
}