# Agentic Obsidian

## Philosophy

Obsidian has created standards for representing knowledge in plaintext on disk. AI agents work in plain text. An Obsidian vault is the right way to collaborate with AI agents on your knowledge base.

## Overview

Agentic Obsidian is a web server that enables AI agents to collaborate with you on Obsidian-compatible knowledge bases. Each knowledge base is a git repository, providing version control, change tracking, and the ability to review agent modifications before committing them.

## Installation & Usage

```bash
npx agentic-obsidian
```

## Configuration

Configuration is stored in `~/.config/agentic-obsidian/configuration.json` with sensible defaults.

Knowledge bases are stored in `~/agentic-obsidian/{knowledge-base-name}/`, each as a separate git repository.

## Interface

### Layout (per knowledge base)

```
┌─────────────────┬──────────────────────┬─────────────────────┐
│    Sidebar      │    Chat Pane         │    File Viewer      │
│                 │                      │                     │
│  Uncommitted    │  ┌────┬────┬────┐   │                     │
│  Changes        │  │Tab1│Tab2│Tab3│   │  (read-only)        │
│  ├─ file.md [M] │  └────┴────┴────┘   │                     │
│  ├─ new.md  [A] │                      │  Shows selected     │
│  └─ old.md  [D] │  Agent chat thread   │  file from sidebar  │
│                 │  for this knowledge  │                     │
│  ─────────────  │  base                │                     │
│                 │                      │                     │
│  File Tree      │                      │                     │
│  ├─ folder/     │                      │                     │
│  │  └─ note.md  │                      │                     │
│  └─ index.md    │                      │                     │
│                 │                      │                     │
└─────────────────┴──────────────────────┴─────────────────────┘
```

### Sidebar

- **Uncommitted Changes**: List of files with uncommitted changes in the git repository, with status icons indicating:
  - `[M]` Modified
  - `[A]` Added
  - `[D]` Deleted
  - `[?]` Untracked
- **File Tree**: Full directory tree of the repository contents

### Chat Pane

- Agent is built with Claude Agent SDK
- Multiple tabs for concurrent chat threads with the AI agent
- Each thread maintains its own conversation context about the knowledge base
- Agent can read, create, and modify files in the knowledge base
- Agent should load from .claude/skills, be able to spawn sub agents
- Agent must have a way to reference files (and specific liens) in the vault which the user can click and it will bring up in the file pane on the right.

### File Viewer

- Displays the currently selected file from the sidebar
- Read-only view (for now)
- Supports markdown rendering for `.md` files

## Knowledge Base Structure

Each knowledge base is:
- An Obsidian-compatible vault (plaintext markdown files with wiki-links)
- A git repository for version control
- Isolated from other knowledge bases

## Future Considerations

- File editing in the viewer pane
- Diff view for uncommitted changes
- Commit interface for staging and committing changes
- Multiple AI model support
- Knowledge base creation/deletion from the UI
- Search across knowledge base contents
