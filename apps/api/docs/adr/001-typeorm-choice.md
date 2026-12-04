# ADR 001: TypeORM for Database Access

## Status
Accepted

## Context
We need a database ORM for the SettleIn API that supports:
- PostgreSQL with advanced features (jsonb, tsvector, GIN indexes)
- Migrations with `synchronize: false` for production safety
- TypeScript integration with strict typing
- Entity-based schema definition
- Good NestJS integration

## Decision
Use **TypeORM** with the `@nestjs/typeorm` integration package.

## Rationale
- **First-party NestJS support**: `@nestjs/typeorm` is maintained by the NestJS team
- **PostgreSQL features**: Native support for jsonb, tsvector, vector (pgvector), GIN indexes
- **Migration system**: Built-in CLI for generating/running migrations, no `synchronize` in production
- **TypeScript**: Decorator-based entities with full type inference
- **Repository pattern**: Familiar `Repository<T>` and `EntityManager` APIs
- **Active maintenance**: Regular updates, large community

## Alternatives Considered
- **Prisma**: Excellent DX but adds a separate query engine binary; less flexible for raw SQL/advanced PG features
- **Drizzle**: Lightweight, SQL-like, but newer ecosystem; `@nestjs/drizzle` exists but less battle-tested
- **Raw pg/Kysely**: Maximum control but more boilerplate for common operations

## Consequences
- Entities use decorators (`@Entity`, `@Column`, etc.)
- Migrations must be generated and committed (`npm run migration:generate`)
- `synchronize: false` enforced in production
- Use `DataSource` for scripts and CLI operations