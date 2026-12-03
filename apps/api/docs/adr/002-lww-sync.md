# ADR 002: Last-Write-Wins Sync with Client Timestamps

## Status
Accepted

## Context
The timeline and document marks need to support offline-first clients. Users may edit data on multiple devices, and changes must sync when connectivity is restored. We need a conflict resolution strategy that:
- Works without server-side vector clocks or CRDTs
- Is simple to implement and reason about
- Preserves user intent (newer edits win)
- Handles clock skew gracefully

## Decision
Use **Last-Write-Wins (LWW)** based on client-provided `client_updated_at` timestamps.

### Protocol
- Client sends changes with `client_updated_at` (ISO 8601)
- Server stores `client_updated_at` alongside each record
- On sync, server applies a change **only if** incoming `client_updated_at` > stored `client_updated_at`
- All changes applied in a single database transaction
- Server returns merged state + `server_time` for client clock sync

### Rejection Rules
- Reject timestamps > 60 seconds in the future (clock skew protection)
- Reject timestamps <= stored value (stale update)

## Rationale
- **Simplicity**: No need for version vectors, CRDTs, or operational transforms
- **User expectation**: "My latest edit wins" matches mental model
- **Offline-friendly**: Works with any client clock, no coordination needed
- **Single transaction**: Atomic merge prevents partial states
- **Audit trail**: `client_updated_at` preserved for debugging

## Alternatives Considered
- **Server timestamps only**: Loses offline edits; client can't express "this is newer"
- **Vector clocks/CRDTs**: Overkill for this use case; adds complexity
- **Operational Transform**: Complex; requires server to understand operation semantics

## Consequences
- Clients **must** send monotonic `client_updated_at` (use `Date.now()` + offset)
- Clock skew > 60s causes rejection; clients should sync `server_time` periodically
- Deleted items: clients send tombstone with timestamp; LWW applies
- Status preservation: user-set `done`/`in_progress` survives regeneration if newer than engine default