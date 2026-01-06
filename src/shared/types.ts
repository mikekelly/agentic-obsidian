// Shared types between server and client

export interface KnowledgeBase {
  name: string;
  path: string;
  createdAt: string;
}

export interface FileChange {
  path: string;
  status: 'M' | 'A' | 'D' | '?'; // Modified, Added, Deleted, Untracked
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  fileReferences?: FileReference[];
}

export interface FileReference {
  path: string;
  line?: number;
  endLine?: number;
}

export interface ChatThread {
  id: string;
  knowledgeBaseName: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface Config {
  port: number;
  knowledgeBasesDir: string;
  anthropicApiKey?: string;
}

// WebSocket message types
export type WSMessageType =
  | 'chat:message'
  | 'chat:response'
  | 'chat:error'
  | 'chat:stream'
  | 'chat:stream:status'
  | 'chat:stream:delta'
  | 'chat:stream:end'
  | 'file:changed'
  | 'git:status:updated';

export interface WSMessage {
  type: WSMessageType;
  threadId?: string;
  payload: unknown;
}

export interface ChatRequestPayload {
  threadId: string;
  message: string;
  knowledgeBaseName: string;
}

export interface ChatResponsePayload {
  threadId: string;
  message: ChatMessage;
}

export interface ChatStreamPayload {
  threadId: string;
  messageId: string;
  chunk: string;
}

export interface ChatStreamStatusPayload {
  threadId: string;
  status: string;
  toolName?: string;
}

export interface ChatStreamDeltaPayload {
  threadId: string;
  delta: string;
}

export interface FileChangedPayload {
  knowledgeBaseName: string;
  changes: FileChange[];
}
