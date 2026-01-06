# Server

Express backend with Claude agent integration.

## Key Files

- `index.ts` — Server entry point, creates Express app and WebSocket server
- `config.ts` — Configuration loading (port, paths, API keys)
- `websocket.ts` — WebSocket handler for real-time chat
- `routes/api.ts` — REST API endpoints
- `agent/` — Claude agent implementation
  - `index.ts` — Agent orchestration, handles tool use loop
  - `tools.ts` — Tool definitions (read_file, write_file, list_files, search_files)
- `services/` — Business logic
  - `knowledgeBase.ts` — Knowledge base CRUD, file operations
  - `chatStore.ts` — Chat thread persistence (JSON files)
  - `git.ts` — Git operations (init, status, commit)

## API Endpoints

### Knowledge Bases
- `GET /api/knowledge-bases` — List all
- `POST /api/knowledge-bases` — Create new
- `GET /api/knowledge-bases/:name/files` — Get file tree
- `GET /api/knowledge-bases/:name/files/*` — Get file content
- `GET /api/knowledge-bases/:name/git/status` — Git status

### Chat
- `GET /api/knowledge-bases/:name/threads` — List threads
- `POST /api/knowledge-bases/:name/threads` — Create thread
- `DELETE /api/knowledge-bases/:name/threads/:id` — Delete thread

## Agent Tools

Claude has access to these tools for interacting with knowledge bases:
- `read_file` — Read file contents
- `write_file` — Create or update files
- `list_files` — List directory contents
- `search_files` — Search for text in files

## Chat Flow

1. Client sends `chat:message` via WebSocket
2. Server adds user message to thread
3. Agent processes with Claude API (streaming)
4. Tool calls are executed, results sent back to Claude
5. Final response saved and broadcast via `chat:response`
