import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnalyticsEvent } from './entities/analytics-event.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(AnalyticsEvent)
    private analyticsRepository: Repository<AnalyticsEvent>,
  ) {}

  async trackEvent(
    userId: string | null,
    eventName: string,
    props: Record<string, unknown>,
  ): Promise<void> {
    const event = this.analyticsRepository.create({
      userId,
      eventName,
      props,
    });
    await this.analyticsRepository.save(event);
  }
}