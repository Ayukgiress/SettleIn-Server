import {
  Controller,
  Get,
  Patch,
  Post,
  Put,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse, ApiConsumes } from '@nestjs/swagger';
import { TimelineService } from './timeline.service';
import { TimelineResponseDto } from './dto/timeline-response.dto';
import { TimelineItemResponseDto } from './dto/timeline-item-response.dto';
import { PatchTimelineItemDto } from './dto/patch-timeline-item.dto';
import { SyncRequestDto, SyncResponseDto } from './dto/sync.dto';
import { UpdateDocumentMarkDto } from './dto/update-document-mark.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { User } from '@modules/users/entities/user.entity';

@ApiTags('timeline')
@Controller('me/timeline')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TimelineController {
  constructor(private readonly timelineService: TimelineService) {}

  @Get('widget')
  @ApiOperation({ summary: 'Lightweight timeline summary for widgets' })
  async getWidgetSummary(@CurrentUser() user: User) {
    return this.timelineService.getWidgetSummary(user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get user timeline' })
  @ApiResponse({ type: TimelineResponseDto })
  async getTimeline(@CurrentUser() user: User): Promise<TimelineResponseDto> {
    return this.timelineService.getTimeline(user.id);
  }

  @Get(':itemKey')
  @ApiOperation({ summary: 'Get a single timeline item' })
  @ApiParam({ name: 'itemKey', example: 'health_coverage_msp' })
  @ApiResponse({ type: TimelineItemResponseDto })
  async getItem(
    @CurrentUser() user: User,
    @Param('itemKey') itemKey: string,
  ): Promise<TimelineItemResponseDto> {
    return this.timelineService.getItem(user.id, itemKey);
  }

  @Patch(':itemKey')
  @ApiOperation({ summary: 'Update timeline item status' })
  @ApiParam({ name: 'itemKey', example: 'apply_sin' })
  @ApiResponse({ type: TimelineItemResponseDto })
  async patchItem(
    @CurrentUser() user: User,
    @Param('itemKey') itemKey: string,
    @Body() dto: PatchTimelineItemDto,
  ): Promise<TimelineItemResponseDto> {
    return this.timelineService.patchItem(user.id, itemKey, dto);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync timeline and documents (last-write-wins)' })
  @ApiResponse({ type: SyncResponseDto })
  async sync(
    @CurrentUser() user: User,
    @Body() dto: SyncRequestDto,
  ): Promise<SyncResponseDto> {
    return this.timelineService.sync(user.id, dto);
  }

  @Get('documents/:itemKey/:docKey/attachments')
  @ApiOperation({ summary: 'List attachments for a document' })
  @ApiParam({ name: 'itemKey', example: 'apply_sin' })
  @ApiParam({ name: 'docKey', example: 'sin_application' })
  async getAttachments(
    @CurrentUser() user: User,
    @Param('itemKey') itemKey: string,
    @Param('docKey') docKey: string,
  ) {
    return this.timelineService.getAttachments(user.id, itemKey, docKey);
  }

  @Post('documents/:itemKey/:docKey/upload')
  @ApiOperation({ summary: 'Upload a document photo' })
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'itemKey', example: 'apply_sin' })
  @ApiParam({ name: 'docKey', example: 'sin_application' })
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocumentFile(
    @CurrentUser() user: User,
    @Param('itemKey') itemKey: string,
    @Param('docKey') docKey: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<{ fileUrl: string }> {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.timelineService.saveDocumentAttachment(user.id, itemKey, docKey, file);
  }

  @Put('documents/:itemKey/:docKey')
  @ApiOperation({ summary: 'Update document mark (have/need)' })
  @ApiParam({ name: 'itemKey', example: 'apply_sin' })
  @ApiParam({ name: 'docKey', example: 'sin_application' })
  @ApiResponse({ type: Object })
  async updateDocumentMark(
    @CurrentUser() user: User,
    @Param('itemKey') itemKey: string,
    @Param('docKey') docKey: string,
    @Body() dto: UpdateDocumentMarkDto,
  ): Promise<{ itemKey: string; documentKey: string; state: 'have' | 'need'; clientUpdatedAt: string }> {
    return this.timelineService.updateDocumentMark(user.id, itemKey, docKey, dto);
  }
}