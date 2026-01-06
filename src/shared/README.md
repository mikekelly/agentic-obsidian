# Shared

TypeScript types shared between client and server.

## Key File

- `types.ts` — All shared type definitions

## Types

### Domain Types
- `KnowledgeBase` — Knowledge base metadata (name, path, createdAt)
- `FileTreeNode` — File/directory tree structure
- `FileChange` — Git status for a file (M/A/D/?)
- `ChatThread` — Chat conversation with messages
- `ChatMessage` — Individual message (user or assistant)
- `FileReference` — Reference to a file location (path, line numbers)
- `Config` — Application configuration

### WebSocket Types
- `WSMessage` — Base WebSocket message structure
- `WSMessageType` — Union of all message types
- `ChatRequestPayload` — Client chat message
- `ChatResponsePayload` — Server chat response
- `ChatStreamStatusPayload` — Tool use status
- `ChatStreamDeltaPayload` — Streaming text chunk
- `FileChangedPayload` — File change notification
