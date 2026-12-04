import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager, In } from 'typeorm';
import { join } from 'path';
import { TimelineItem } from './entities/timeline-item.entity';
import { DocumentMark } from './entities/document-mark.entity';
import { DocumentAttachment } from './entities/document-attachment.entity';
import { CountryPackVersion } from '@modules/country-packs/entities/country-pack-version.entity';
import { UserProfile } from '@modules/users/entities/user-profile.entity';
import { TimelineResponseDto } from './dto/timeline-response.dto';
import { TimelineItemResponseDto } from './dto/timeline-item-response.dto';
import { PatchTimelineItemDto } from './dto/patch-timeline-item.dto';
import { SyncRequestDto, SyncResponseDto } from './dto/sync.dto';
import { UpdateDocumentMarkDto } from './dto/update-document-mark.dto';

interface EngineTimelineItem {
  key: string;
  dueDate: string;
  priority: number;
}

@Injectable()
export class TimelineService {
  constructor(
    @InjectRepository(TimelineItem)
    private timelineRepository: Repository<TimelineItem>,
    @InjectRepository(DocumentMark)
    private documentMarkRepository: Repository<DocumentMark>,
    @InjectRepository(DocumentAttachment)
    private documentAttachmentRepository: Repository<DocumentAttachment>,
    @InjectRepository(CountryPackVersion)
    private packRepository: Repository<CountryPackVersion>,
  ) {}

  async getWidgetSummary(userId: string): Promise<{
    overdueCount: number;
    totalCount: number;
    doneCount: number;
    nextItems: { itemKey: string; title: string; dueDate: string; priority: number }[];
  }> {
    const items = await this.timelineRepository.find({
      where: { userId },
      relations: ['packVersion'],
      order: { dueDate: 'ASC', priority: 'ASC' },
    });

    const now = new Date();
    const overdueCount = items.filter((i) => i.status !== 'done' && new Date(i.dueDate) < now).length;
    const doneCount = items.filter((i) => i.status === 'done').length;

    const upcoming = items
      .filter((i) => i.status !== 'done' && new Date(i.dueDate) >= now)
      .slice(0, 3)
      .map((item) => {
        const packContent = item.packVersion?.content as Record<string, unknown> | undefined;
        const itemContent = packContent?.['items'] as Record<string, unknown> | undefined;
        const itemData = itemContent?.[item.itemKey] as Record<string, unknown> | undefined;
        return {
          itemKey: item.itemKey,
          title: (itemData?.['title'] as string) || item.itemKey,
          dueDate: new Date(item.dueDate).toISOString().split('T')[0]!,
          priority: item.priority,
        };
      });

    return {
      overdueCount,
      totalCount: items.length,
      doneCount,
      nextItems: upcoming,
    };
  }

  async getAttachments(
    userId: string,
    itemKey: string,
    docKey: string,
  ): Promise<{ id: string; fileUrl: string; mimeType: string; createdAt: string }[]> {
    const attachments = await this.documentAttachmentRepository.find({
      where: { userId, itemKey, docKey },
      order: { createdAt: 'DESC' },
    });

    const baseUrl = (process.env.API_BASE_URL ?? '').replace(/\/$/, '');
    return attachments.map((a) => ({
      id: a.id,
      fileUrl: `${baseUrl}/${a.filePath.replace(/\\/g, '/')}`,
      mimeType: a.mimeType,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async saveDocumentAttachment(
    userId: string,
    itemKey: string,
    docKey: string,
    file: Express.Multer.File,
  ): Promise<{ fileUrl: string }> {
    const existing = await this.documentAttachmentRepository.findOne({
      where: { userId, itemKey, docKey },
    });

    const filePath = join('uploads', file.filename);

    if (existing) {
      existing.filePath = filePath;
      existing.mimeType = file.mimetype;
      await this.documentAttachmentRepository.save(existing);
    } else {
      await this.documentAttachmentRepository.save(
        this.documentAttachmentRepository.create({ userId, itemKey, docKey, filePath, mimeType: file.mimetype }),
      );
    }

    const baseUrl = (process.env.API_BASE_URL ?? '').replace(/\/$/, '');
    return { fileUrl: `${baseUrl}/uploads/${file.filename}` };
  }

  async regenerateTimeline(userId: string, packVersionId: string): Promise<void> {
    const pack = await this.packRepository.findOne({
      where: { id: packVersionId },
    });

    if (!pack) {
      throw new NotFoundException({
        code: 'PACK_NOT_FOUND',
        message: 'Country pack version not found',
      });
    }

    const profile = await this.getUserProfile(userId);
    if (!profile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'User profile not found',
      });
    }

    const engineItems = this.generateTimeline({
      arrivalDate: profile.arrivalDate,
      permitType: profile.permitType,
      status: profile.status,
      jobStartDate: profile.jobStartDate || undefined,
      originCountry: profile.originCountry || undefined,
      educationLevel: profile.educationLevel || undefined,
      packContent: pack.content as Record<string, unknown>,
    });

    await this.upsertTimelineItems(userId, packVersionId, engineItems);
  }

  private generateTimeline(params: {
    arrivalDate: Date;
    permitType: string;
    status: string;
    jobStartDate?: Date;
    originCountry?: string;
    educationLevel?: string;
    packContent: Record<string, unknown>;
  }): EngineTimelineItem[] {
    const PRIORITY_MAP: Record<string, number> = { high: 1, medium: 2, low: 3 };
    const rawItems = params.packContent['items'];
    if (!rawItems) return [];

    const packItems: Array<Record<string, unknown>> = Array.isArray(rawItems)
      ? (rawItems as Record<string, unknown>[])
      : Object.entries(rawItems as Record<string, unknown>).map(([k, v]) => ({ key: k, ...(v as object) }));

    const arrival = new Date(params.arrivalDate);

    return packItems.map((itemData, index) => {
      const key = (itemData['key'] as string) || String(index);
      const rawPriority = itemData['priority'];
      const priority = typeof rawPriority === 'number'
        ? rawPriority
        : PRIORITY_MAP[String(rawPriority).toLowerCase()] ?? 2;
      const offset = typeof itemData['due_offset_days'] === 'number' ? (itemData['due_offset_days'] as number) : index * 7;
      const dueDate = new Date(arrival);
      dueDate.setDate(arrival.getDate() + offset);
      return { key, dueDate: dueDate.toISOString().split('T')[0]!, priority };
    });
  }

  private async getUserProfile(userId: string): Promise<UserProfile | null> {
    const user = await this.timelineRepository.manager.findOne('users', {
      where: { id: userId },
      relations: ['profile'],
    });
    return (user as { profile?: UserProfile })?.profile || null;
  }

  private async upsertTimelineItems(
    userId: string,
    packVersionId: string,
    engineItems: EngineTimelineItem[],
  ): Promise<void> {
    const existingItems = await this.timelineRepository.find({
      where: { userId },
    });

    const existingMap = new Map(existingItems.map((item) => [item.itemKey, item]));
    const newKeys = new Set(engineItems.map((item) => item.key));

    for (const engineItem of engineItems) {
      const existing = existingMap.get(engineItem.key);

      if (existing) {
        existing.dueDate = new Date(engineItem.dueDate);
        existing.priority = engineItem.priority;
        existing.packVersionId = packVersionId;
        existing.updatedAt = new Date();
        await this.timelineRepository.save(existing);
      } else {
        const newItem = this.timelineRepository.create({
          userId,
          packVersionId,
          itemKey: engineItem.key,
          dueDate: new Date(engineItem.dueDate),
          status: 'not_started',
          priority: engineItem.priority,
          clientUpdatedAt: new Date(),
        });
        await this.timelineRepository.save(newItem);
      }
    }

    for (const existing of existingItems) {
      if (!newKeys.has(existing.itemKey) && existing.status === 'not_started') {
        await this.timelineRepository.remove(existing);
        await this.documentMarkRepository.delete({
          userId,
          itemKey: existing.itemKey,
        });
      }
    }
  }

  async getItem(userId: string, itemKey: string): Promise<TimelineItemResponseDto> {
    const item = await this.timelineRepository.findOne({
      where: { userId, itemKey },
      relations: ['packVersion'],
    });

    if (!item) {
      throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Timeline item not found' });
    }

    const packContent = item.packVersion?.content as Record<string, unknown> | undefined;
    const rawItems = packContent?.['items'];
    const itemsArr: Record<string, unknown>[] = Array.isArray(rawItems)
      ? (rawItems as Record<string, unknown>[])
      : Object.entries((rawItems ?? {}) as Record<string, unknown>).map(([k, v]) => ({ key: k, ...(v as object) }));
    const itemData = itemsArr.find((i) => i['key'] === itemKey);

    return {
      itemKey: item.itemKey,
      title: (itemData?.['title'] as Record<string, string>)?.[item.packVersion?.countryCode?.toLowerCase() ?? 'en'] ||
             (itemData?.['title'] as Record<string, string>)?.['en'] ||
             (itemData?.['title'] as string) || item.itemKey,
      summary: (itemData?.['summary'] as string) || '',
      steps: (itemData?.['steps'] as string[]) || [],
      documents: (itemData?.['documents'] as Array<{ key: string; title: string; required: boolean }>) || [],
      dueDate: new Date(item.dueDate).toISOString().split('T')[0]!,
      priority: item.priority,
      status: item.status,
      isOverdue: item.status !== 'done' && new Date(item.dueDate) < new Date(),
      clientUpdatedAt: new Date(item.clientUpdatedAt).toISOString(),
    };
  }

  async getTimeline(userId: string): Promise<TimelineResponseDto> {
    const items = await this.timelineRepository.find({
      where: { userId },
      relations: ['packVersion'],
      order: { dueDate: 'ASC', priority: 'ASC' },
    });

    const packVersionIds = [...new Set(items.map((i) => i.packVersionId))];
    const packs = await this.packRepository.findByIds(packVersionIds);
    const packMap = new Map(packs.map((p) => [p.id, p.content]));

    const responseItems: TimelineItemResponseDto[] = items.map((item) => {
      const packContent = packMap.get(item.packVersionId) as Record<string, unknown> | undefined;
      const itemContent = packContent?.['items'] as Record<string, unknown> | undefined;
      const itemData = itemContent?.[item.itemKey] as Record<string, unknown> | undefined;

      return {
        itemKey: item.itemKey,
        title: (itemData?.['title'] as string) || item.itemKey,
        summary: (itemData?.['summary'] as string) || '',
        steps: (itemData?.['steps'] as string[]) || [],
        documents: (itemData?.['documents'] as Array<{ key: string; title: string; required: boolean }>) || [],
        dueDate: new Date(item.dueDate).toISOString().split('T')[0]!,
        priority: item.priority,
        status: item.status,
        isOverdue: item.status !== 'done' && new Date(item.dueDate) < new Date(),
        clientUpdatedAt: new Date(item.clientUpdatedAt).toISOString(),
      };
    });

    return {
      items: responseItems,
      serverTime: new Date().toISOString(),
    };
  }

  async patchItem(
    userId: string,
    itemKey: string,
    dto: PatchTimelineItemDto,
  ): Promise<TimelineItemResponseDto> {
    const item = await this.timelineRepository.findOne({
      where: { userId, itemKey },
      relations: ['packVersion'],
    });

    if (!item) {
      throw new NotFoundException({
        code: 'ITEM_NOT_FOUND',
        message: 'Timeline item not found',
      });
    }

    const clientTime = new Date(dto.clientUpdatedAt);
    if (clientTime > new Date(Date.now() + 60000)) {
      throw new BadRequestException({
        code: 'FUTURE_TIMESTAMP',
        message: 'client_updated_at cannot be in the future',
      });
    }

    if (clientTime <= new Date(item.clientUpdatedAt)) {
      throw new BadRequestException({
        code: 'STALE_UPDATE',
        message: 'Update is older than current version',
      });
    }

    item.status = dto.status;
    item.clientUpdatedAt = clientTime;
    item.updatedAt = new Date();

    await this.timelineRepository.save(item);

    const packContent = item.packVersion.content as Record<string, unknown> | undefined;
    const itemContent = packContent?.['items'] as Record<string, unknown> | undefined;
    const itemData = itemContent?.[item.itemKey] as Record<string, unknown> | undefined;

    return {
      itemKey: item.itemKey,
      title: (itemData?.['title'] as string) || item.itemKey,
      summary: (itemData?.['summary'] as string) || '',
      steps: (itemData?.['steps'] as string[]) || [],
      documents: (itemData?.['documents'] as Array<{ key: string; title: string; required: boolean }>) || [],
      dueDate: new Date(item.dueDate).toISOString().split('T')[0]!,
      priority: item.priority,
      status: item.status,
      isOverdue: item.status !== 'done' && new Date(item.dueDate) < new Date(),
      clientUpdatedAt: new Date(item.clientUpdatedAt).toISOString(),
    };
  }

  async sync(userId: string, dto: SyncRequestDto): Promise<SyncResponseDto> {
    return this.timelineRepository.manager.transaction(
      async (entityManager: EntityManager) => {
        for (const change of dto.changes) {
          await this.applyTimelineChange(entityManager, userId, change);
        }

        for (const docChange of dto.documents) {
          await this.applyDocumentChange(entityManager, userId, docChange);
        }

        return this.getTimelineForSync(entityManager, userId);
      },
    );
  }

  private async applyTimelineChange(
    entityManager: EntityManager,
    userId: string,
    change: { itemKey: string; status: string; clientUpdatedAt: string; deviceId?: string },
  ): Promise<void> {
    const item = await entityManager.findOne(TimelineItem, {
      where: { userId, itemKey: change.itemKey },
    });

    if (!item) return;

    const clientTime = new Date(change.clientUpdatedAt);
    if (clientTime > new Date(Date.now() + 60000)) {
      throw new BadRequestException({
        code: 'FUTURE_TIMESTAMP',
        message: 'client_updated_at cannot be in the future',
      });
    }

    const existingTime = new Date(item.clientUpdatedAt);
    if (clientTime < existingTime) return;
    if (
      clientTime.getTime() === existingTime.getTime() &&
      (change.deviceId ?? '') <= ((item as TimelineItem & { deviceId?: string }).deviceId ?? '')
    ) return;

    item.status = change.status as 'not_started' | 'in_progress' | 'done';
    item.clientUpdatedAt = clientTime;
    item.updatedAt = new Date();

    await entityManager.save(item);
  }

  private async applyDocumentChange(
    entityManager: EntityManager,
    userId: string,
    change: { itemKey: string; documentKey: string; state: string; clientUpdatedAt: string; deviceId?: string },
  ): Promise<void> {
    const clientTime = new Date(change.clientUpdatedAt);
    if (clientTime > new Date(Date.now() + 60000)) {
      throw new BadRequestException({
        code: 'FUTURE_TIMESTAMP',
        message: 'client_updated_at cannot be in the future',
      });
    }

    const existing = await entityManager.findOne(DocumentMark, {
      where: {
        userId,
        itemKey: change.itemKey,
        documentKey: change.documentKey,
      },
    });

    if (existing) {
      const existingTime = new Date(existing.clientUpdatedAt);
      if (clientTime < existingTime) return;
      if (
        clientTime.getTime() === existingTime.getTime() &&
        (change.deviceId ?? '') <= ((existing as DocumentMark & { deviceId?: string }).deviceId ?? '')
      ) return;

      existing.state = change.state as 'have' | 'need';
      existing.clientUpdatedAt = clientTime;
      await entityManager.save(existing);
    } else {
      const newMark = entityManager.create(DocumentMark, {
        userId,
        itemKey: change.itemKey,
        documentKey: change.documentKey,
        state: change.state as 'have' | 'need',
        clientUpdatedAt: clientTime,
      });
      await entityManager.save(newMark);
    }
  }

  private async getTimelineForSync(
    entityManager: EntityManager,
    userId: string,
  ): Promise<SyncResponseDto> {
    const items = await entityManager.find(TimelineItem, {
      where: { userId },
      relations: ['packVersion'],
      order: { dueDate: 'ASC', priority: 'ASC' },
    });

    const packVersionIds = [...new Set(items.map((i) => i.packVersionId))];
    const packs = await entityManager.findByIds(CountryPackVersion, packVersionIds);
    const packMap = new Map(packs.map((p) => [p.id, p.content]));

    const timeline = items.map((item) => {
      const packContent = packMap.get(item.packVersionId) as Record<string, unknown> | undefined;
      const itemContent = packContent?.['items'] as Record<string, unknown> | undefined;
      const itemData = itemContent?.[item.itemKey] as Record<string, unknown> | undefined;

      return {
        itemKey: item.itemKey,
        title: (itemData?.['title'] as string) || item.itemKey,
        summary: (itemData?.['summary'] as string) || '',
        steps: (itemData?.['steps'] as string[]) || [],
        documents: (itemData?.['documents'] as Array<{ key: string; title: string; required: boolean }>) || [],
        dueDate: new Date(item.dueDate).toISOString().split('T')[0]!,
        priority: item.priority,
        status: item.status,
        isOverdue: item.status !== 'done' && new Date(item.dueDate) < new Date(),
        clientUpdatedAt: new Date(item.clientUpdatedAt).toISOString(),
      };
    });

    const documents = await entityManager.find(DocumentMark, {
      where: { userId },
    });

    return {
      timeline,
      documents: documents.map((d) => ({
        itemKey: d.itemKey,
        documentKey: d.documentKey,
        state: d.state,
        clientUpdatedAt: new Date(d.clientUpdatedAt).toISOString(),
      })),
      serverTime: new Date().toISOString(),
    };
  }

  async updateDocumentMark(
    userId: string,
    itemKey: string,
    documentKey: string,
    dto: UpdateDocumentMarkDto,
  ): Promise<{ itemKey: string; documentKey: string; state: 'have' | 'need'; clientUpdatedAt: string }> {
    const clientTime = new Date(dto.clientUpdatedAt);
    if (clientTime > new Date(Date.now() + 60000)) {
      throw new BadRequestException({
        code: 'FUTURE_TIMESTAMP',
        message: 'client_updated_at cannot be in the future',
      });
    }

    let mark = await this.documentMarkRepository.findOne({
      where: { userId, itemKey, documentKey },
    });

    if (mark) {
      if (clientTime <= new Date(mark.clientUpdatedAt)) {
        throw new BadRequestException({
          code: 'STALE_UPDATE',
          message: 'Update is older than current version',
        });
      }
      mark.state = dto.state;
      mark.clientUpdatedAt = clientTime;
    } else {
      mark = this.documentMarkRepository.create({
        userId,
        itemKey,
        documentKey,
        state: dto.state,
        clientUpdatedAt: clientTime,
      });
    }

    await this.documentMarkRepository.save(mark);

    return {
      itemKey: mark.itemKey,
      documentKey: mark.documentKey,
      state: mark.state,
      clientUpdatedAt: new Date(mark.clientUpdatedAt).toISOString(),
    };
  }
}