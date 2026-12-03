import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { UserProfile } from './entities/user-profile.entity';
import { TimelineModule } from '@modules/timeline/timeline.module';
import { CountryPacksModule } from '@modules/country-packs/country-packs.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, UserProfile]),
    TimelineModule,
    CountryPacksModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}