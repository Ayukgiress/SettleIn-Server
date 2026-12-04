import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PackChunk } from '@modules/country-packs/entities/pack-chunk.entity';
import { Retriever, RetrievalResult } from './retriever.interface';

@Injectable()
export class KeywordRetriever implements Retriever {
  constructor(
    @InjectRepository(PackChunk)
    private chunkRepository: Repository<PackChunk>,
  ) {}

  async retrieve(
    query: string,
    language: string,
    packVersionId: string,
    limit: number = 5,
  ): Promise<RetrievalResult[]> {
    const keywords = this.extractKeywords(query);

    if (keywords.length === 0) {
      return [];
    }

    const tsQuery = keywords.map((k) => `${k}:*`).join(' | ');

    const results = await this.chunkRepository
      .createQueryBuilder('chunk')
      .select([
        'chunk.id',
        'chunk.itemKey',
        'chunk.language',
        'chunk.text',
        'chunk.searchVector',
      ])
      .where('chunk.packVersionId = :packVersionId', { packVersionId })
      .andWhere('chunk.language = :language', { language })
      .andWhere('chunk.searchVector @@ plainto_tsquery(:tsQuery)', { tsQuery })
      .orderBy('ts_rank_cd(chunk.searchVector, plainto_tsquery(:tsQuery))', 'DESC')
      .limit(limit)
      .getRawMany();

    return results.map((r) => ({
      chunkKey: `${r.chunk_itemKey}:${r.chunk_language}`,
      itemKey: r.chunk_itemKey,
      language: r.chunk_language,
      text: r.chunk_text,
      score: 1.0,
    }));
  }

  private extractKeywords(query: string): string[] {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'how', 'what', 'when', 'where', 'why',
      'can', 'i', 'do', 'get', 'apply', 'need', 'have', 'is', 'are', 'my',
      'me', 'you', 'your', 'our', 'we', 'us', 'they', 'them', 'their',
    ]);

    return query
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w))
      .slice(0, 10);
  }
}