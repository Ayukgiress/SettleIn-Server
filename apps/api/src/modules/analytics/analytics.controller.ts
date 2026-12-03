import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { AnalyticsEventDto } from './dto/analytics-event.dto';
import { OptionalJwtAuthGuard } from '@common/guards/optional-jwt-auth.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { User } from '@modules/users/entities/user.entity';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Post('events')
  @UseGuards(OptionalJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Track analytics event' })
  @ApiBearerAuth()
  @ApiResponse({ status: 200, description: 'Event recorded' })
  async trackEvent(
    @CurrentUser() user: User | null,
    @Body() dto: AnalyticsEventDto,
  ): Promise<{ success: boolean }> {
    await this.analyticsService.trackEvent(user?.id || null, dto.eventName, dto.props || {});
    return { success: true };
  }
}