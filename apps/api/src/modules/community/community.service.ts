import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { CommunityQuestion } from './entities/community-question.entity';
import { CommunityAnswer } from './entities/community-answer.entity';
import { AnswerVote } from './entities/answer-vote.entity';
import { CreateQuestionDto, VoteAnswerDto, CreateAnswerDto, VerifyAnswerDto } from './dto/community.dto';
import { User } from '@modules/users/entities/user.entity';

@Injectable()
export class CommunityService {
  constructor(
    @InjectRepository(CommunityQuestion)
    private questionRepo: Repository<CommunityQuestion>,
    @InjectRepository(CommunityAnswer)
    private answerRepo: Repository<CommunityAnswer>,
    @InjectRepository(AnswerVote)
    private voteRepo: Repository<AnswerVote>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  async getQuestions(userId: string, params: { tag?: string; search?: string; page?: number }) {
    const page = Math.max(1, params.page ?? 1);
    const take = 20;
    const skip = (page - 1) * take;

    const where: Record<string, unknown> = {};
    if (params.search) where['title'] = ILike(`%${params.search}%`);

    const [questions, total] = await this.questionRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      take,
      skip,
      relations: ['answers', 'answers.user', 'user'],
    });

    // Filter by tag in-memory (simple-array column)
    const filtered = params.tag
      ? questions.filter((q) => q.tags.includes(params.tag!))
      : questions;

    // Fetch user votes for all answers in one query
    const answerIds = filtered.flatMap((q) => q.answers.map((a) => a.id));
    const votes = answerIds.length
      ? await this.voteRepo.find({ where: answerIds.map((id) => ({ userId, answerId: id })) })
      : [];
    const voteMap = new Map(votes.map((v) => [v.answerId, v.vote]));

    return {
      questions: filtered.map((q) => this.formatQuestion(q, voteMap)),
      total,
    };
  }

  async createQuestion(userId: string, dto: CreateQuestionDto) {
    const q = this.questionRepo.create({
      userId,
      title: dto.title,
      body: dto.body ?? '',
      tags: dto.tags ?? [],
    });
    const saved = await this.questionRepo.save(q);
    const full = await this.questionRepo.findOne({
      where: { id: saved.id },
      relations: ['answers', 'user'],
    });
    return this.formatQuestion(full!, new Map());
  }

  async getQuestion(userId: string, questionId: string) {
    const q = await this.questionRepo.findOne({
      where: { id: questionId },
      relations: ['answers', 'answers.user', 'user'],
    });
    if (!q) throw new NotFoundException('Question not found');

    const answerIds = q.answers.map((a) => a.id);
    const votes = answerIds.length
      ? await this.voteRepo.find({ where: answerIds.map((id) => ({ userId, answerId: id })) })
      : [];
    const voteMap = new Map(votes.map((v) => [v.answerId, v.vote]));
    return this.formatQuestion(q, voteMap);
  }

  async createAnswer(userId: string, questionId: string, dto: CreateAnswerDto) {
    const question = await this.questionRepo.findOne({ where: { id: questionId } });
    if (!question) throw new NotFoundException('Question not found');

    const answer = this.answerRepo.create({ userId, questionId, body: dto.body });
    await this.answerRepo.save(answer);

    const full = await this.answerRepo.findOne({ where: { id: answer.id }, relations: ['user'] });
    const a = full!;
    return {
      id: a.id,
      body: a.body,
      authorName: (a.user as User & { email?: string })?.email?.split('@')[0] ?? 'Anonymous',
      isVerified: a.isVerified,
      upvotes: a.upvotes,
      downvotes: a.downvotes,
      userVote: null,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async verifyAnswer(answerId: string, dto: VerifyAnswerDto) {
    const answer = await this.answerRepo.findOne({ where: { id: answerId }, relations: ['user'] });
    if (!answer) throw new NotFoundException('Answer not found');
    answer.isVerified = dto.isVerified;
    await this.answerRepo.save(answer);
    return {
      id: answer.id,
      body: answer.body,
      authorName: (answer.user as User & { email?: string })?.email?.split('@')[0] ?? 'Anonymous',
      isVerified: answer.isVerified,
      upvotes: answer.upvotes,
      downvotes: answer.downvotes,
      createdAt: answer.createdAt.toISOString(),
    };
  }

  async voteOnAnswer(userId: string, answerId: string, dto: VoteAnswerDto) {
    const answer = await this.answerRepo.findOne({ where: { id: answerId } });
    if (!answer) throw new NotFoundException('Answer not found');

    const existing = await this.voteRepo.findOne({ where: { userId, answerId } });

    if (dto.vote === 0) {
      // Remove vote
      if (existing) {
        if (existing.vote === 1) answer.upvotes = Math.max(0, answer.upvotes - 1);
        else answer.downvotes = Math.max(0, answer.downvotes - 1);
        await this.voteRepo.remove(existing);
      }
    } else if (existing) {
      // Change vote
      if (existing.vote !== dto.vote) {
        if (dto.vote === 1) { answer.upvotes++; answer.downvotes = Math.max(0, answer.downvotes - 1); }
        else { answer.downvotes++; answer.upvotes = Math.max(0, answer.upvotes - 1); }
        existing.vote = dto.vote;
        await this.voteRepo.save(existing);
      }
    } else {
      // New vote
      if (dto.vote === 1) answer.upvotes++;
      else answer.downvotes++;
      await this.voteRepo.save(this.voteRepo.create({ userId, answerId, vote: dto.vote }));
    }

    await this.answerRepo.save(answer);
    const userVote = dto.vote === 0 ? null : dto.vote;
    return { upvotes: answer.upvotes, downvotes: answer.downvotes, userVote };
  }

  private formatQuestion(q: CommunityQuestion, voteMap: Map<string, 1 | -1>) {
    return {
      id: q.id,
      title: q.title,
      body: q.body,
      tags: q.tags.filter(Boolean),
      authorName: (q.user as User & { email?: string })?.email?.split('@')[0] ?? 'Anonymous',
      answers: (q.answers ?? []).map((a) => ({
        id: a.id,
        body: a.body,
        authorName: (a.user as User & { email?: string })?.email?.split('@')[0] ?? 'Anonymous',
        isVerified: a.isVerified,
        upvotes: a.upvotes,
        downvotes: a.downvotes,
        userVote: voteMap.get(a.id) ?? null,
        createdAt: a.createdAt.toISOString(),
      })),
      createdAt: q.createdAt.toISOString(),
    };
  }
}
