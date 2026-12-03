# SettleIn API

Backend API for SettleIn - a modular monolith built with NestJS, TypeScript, PostgreSQL, and TypeORM.

## Quick Start

### Prerequisites

- Node.js 22+
- PostgreSQL 15+
- npm or yarn

### Installation

```bash
cd apps/api
npm install
cp .env.example .env
# Edit .env with your configuration
```

### Database Setup

```bash
# Run migrations
npm run migration:run

# Or generate a new migration
npm run migration:generate -- -n MigrationName
```

### Development

```bash
# Start in development mode with hot reload
npm run start:dev

# Run tests
npm test

# Run e2e tests
npm run test:e2e

# Lint
npm run lint

# Build
npm run build
```

### Publish a Country Pack

```bash
npm run publish:pack -- path/to/pack.json
```

The pack JSON must follow the schema in `packages/country-packs/schema/pack.schema.json` and all `sourceUrl` hosts must be in the official allowlist (configured via `OFFICIAL_SOURCE_HOSTS` env var).

### Docker

```bash
# Build image
docker build -t settlein-api .

# Run container
docker run -p 3000:3000 --env-file .env settlein-api
```

### API Documentation

Swagger UI available at `/docs` when running.

### Environment Variables

See `.env.example` for all required variables.

Key variables:
- `DATABASE_*` - PostgreSQL connection
- `JWT_SECRET` - Secret for JWT signing (min 32 chars)
- `JWT_ACCESS_TTL` - Access token TTL (default: 15m)
- `JWT_REFRESH_TTL` - Refresh token TTL (default: 7d)
- `CORS_ORIGIN` - Frontend origin
- `OFFICIAL_SOURCE_HOSTS` - Comma-separated list of allowed source URL hosts
- `LLM_PROVIDER` - `mock` or `openai`
- `LLM_API_KEY` - OpenAI API key (if using openai)
- `CHAT_DAILY_LIMIT_PER_USER` - Daily question limit per user
- `CHAT_GLOBAL_DAILY_SPEND_CAP_USD` - Global daily spend cap

### Health Check

```
GET /health
```

Returns database connectivity status.

## Architecture

### Modules

- **auth** - Registration, login, JWT/refresh tokens, logout
- **users** - Profile management, account deletion
- **country-packs** - Active pack retrieval, publishing (CLI)
- **timeline** - Timeline generation, sync, document marks
- **chat** - Ask SettleIn with RAG pipeline
- **analytics** - Event tracking (whitelisted events)
- **health** - Health checks

### Data Model

See migrations in `src/database/migrations/`.

Key tables:
- `users` - User accounts
- `user_profiles` - Settlement profile
- `country_pack_versions` - Country pack versions (one published per country+region)
- `timeline_items` - User timeline items
- `document_marks` - Document have/need status
- `pack_chunks` - Searchable chunks for RAG
- `chat_logs` - Chat history
- `refresh_tokens` - Rotating refresh tokens
- `analytics_events` - Analytics events

### Sync Protocol

`POST /me/sync` implements last-write-wins with `client_updated_at` timestamps. Conflicts resolved server-side in a single transaction.

### Chat Pipeline

1. Retrieve top-k chunks via PostgreSQL full-text search (keyword)
2. Build constrained prompt with user profile + upcoming items
3. Call LLM provider (mock or OpenAI)
4. Validate output: JSON format, citations from retrieved set
5. Refuse if insufficient support or invalid citations
6. Log exchange (with sensitive ID redaction)

## Testing

```bash
# Unit tests
npm test

# E2E tests (requires test database)
npm run test:e2e
```

E2E tests cover:
- Auth: register/login/refresh rotation, reuse detection
- Profile: timeline regeneration, status preservation
- Sync: conflict resolution (older loses, newer wins)
- Packs: validation, official source allowlist
- Chat: valid answer, no-citation refusal, invalid-citation refusal, sensitive ID warning
- Deletion: cascade removal of all user data