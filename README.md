# Agentic Obsidian

AI-powered knowledge base collaboration using Obsidian-compatible vaults. Chat with Claude to explore, edit, and manage your markdown notes.

## Quick Start

```bash
# Install dependencies
npm install

# Set your Anthropic API key
export ANTHROPIC_API_KEY=your-key-here

# Run in development mode
npm run dev

# Or build and run production
npm run build
npm start
```

The app will be available at `http://localhost:3000`.

## Project Structure

- `src/client/` — React frontend ([README](src/client/README.md))
- `src/server/` — Express backend with Claude agent ([README](src/server/README.md))
- `src/shared/` — Shared TypeScript types ([README](src/shared/README.md))
- `tests/` — Test files (vitest for unit, playwright for e2e)

## How It Works

1. Create a **knowledge base** (an Obsidian-compatible vault with git)
2. Browse files in the **sidebar** and view them in the **file viewer**
3. Chat with Claude in the **chat pane** — Claude can read and edit your files
4. Changes are tracked via git and shown in the sidebar

## Development

```bash
npm run dev          # Start dev server (client + server)
npm test             # Run unit tests
npm run test:e2e     # Run e2e tests
npm run typecheck    # Type check
npm run lint         # Lint
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Backend**: Express, WebSocket (ws)
- **AI**: Anthropic Claude SDK with tool use
- **Storage**: File system with git versioning

## Configuration

Environment variables:
- `ANTHROPIC_API_KEY` — Required for Claude integration
- `PORT` — Server port (default: 3000)
- `KNOWLEDGE_BASES_DIR` — Where vaults are stored (default: `~/.agentic-obsidian/knowledge-bases`)
