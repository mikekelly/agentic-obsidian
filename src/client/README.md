# Client

React frontend for Agentic Obsidian.

## Key Files

- `App.tsx` — Main application component, orchestrates all state
- `main.tsx` — Entry point, renders App into DOM
- `components/` — UI components
  - `Sidebar.tsx` — File tree and git status display
  - `ChatPane.tsx` — Chat interface with Claude
  - `FileViewer.tsx` — Markdown/code file viewer with syntax highlighting
- `hooks/` — Custom React hooks
  - `useApi.ts` — REST API client for knowledge bases, files, threads
  - `useWebSocket.ts` — WebSocket connection for real-time chat

## Architecture

Three-pane layout:
1. **Sidebar** (left) — File browser + git changes
2. **ChatPane** (center) — Conversation with Claude
3. **FileViewer** (right) — Selected file content

State flows through `App.tsx` which manages:
- Knowledge base selection
- File tree and git status (polled every 2s)
- Chat threads and messages
- WebSocket subscriptions for streaming responses

## WebSocket Events

The client subscribes to these events from the server:
- `chat:response` — Final message from Claude
- `chat:error` — Error during processing
- `chat:stream:status` — Tool use status updates
- `chat:stream:delta` — Streaming text chunks
- `chat:stream:end` — Stream complete
