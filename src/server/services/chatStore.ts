import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import type { ChatThread, ChatMessage } from '../../shared/types.js';
import { getKnowledgeBasesDir } from '../config.js';

// Chat threads are stored in each knowledge base's .agentic directory
const AGENTIC_DIR = '.agentic';
const THREADS_FILE = 'threads.json';

export class ChatStore {
  private getThreadsPath(knowledgeBaseName: string): string {
    const kbDir = path.join(getKnowledgeBasesDir(), knowledgeBaseName);
    return path.join(kbDir, AGENTIC_DIR, THREADS_FILE);
  }

  private ensureAgenticDir(knowledgeBaseName: string): void {
    const kbDir = path.join(getKnowledgeBasesDir(), knowledgeBaseName);
    const agenticDir = path.join(kbDir, AGENTIC_DIR);
    if (!fs.existsSync(agenticDir)) {
      fs.mkdirSync(agenticDir, { recursive: true });
    }
  }

  async getThreads(knowledgeBaseName: string): Promise<ChatThread[]> {
    const threadsPath = this.getThreadsPath(knowledgeBaseName);
    if (!fs.existsSync(threadsPath)) {
      return [];
    }

    try {
      const content = fs.readFileSync(threadsPath, 'utf-8');
      return JSON.parse(content) as ChatThread[];
    } catch {
      return [];
    }
  }

  async getThread(knowledgeBaseName: string, threadId: string): Promise<ChatThread | null> {
    const threads = await this.getThreads(knowledgeBaseName);
    return threads.find((t) => t.id === threadId) || null;
  }

  async createThread(knowledgeBaseName: string, title?: string): Promise<ChatThread> {
    this.ensureAgenticDir(knowledgeBaseName);

    const thread: ChatThread = {
      id: uuidv4(),
      knowledgeBaseName,
      title: title || 'New Chat',
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const threads = await this.getThreads(knowledgeBaseName);
    threads.push(thread);
    await this.saveThreads(knowledgeBaseName, threads);

    return thread;
  }

  async addMessage(
    knowledgeBaseName: string,
    threadId: string,
    message: Omit<ChatMessage, 'id' | 'timestamp'>
  ): Promise<ChatMessage> {
    const threads = await this.getThreads(knowledgeBaseName);
    const threadIndex = threads.findIndex((t) => t.id === threadId);

    if (threadIndex === -1) {
      throw new Error(`Thread ${threadId} not found`);
    }

    const newMessage: ChatMessage = {
      ...message,
      id: uuidv4(),
      timestamp: new Date().toISOString(),
    };

    threads[threadIndex].messages.push(newMessage);
    threads[threadIndex].updatedAt = new Date().toISOString();

    // Update thread title from first user message if still default
    if (
      threads[threadIndex].title === 'New Chat' &&
      message.role === 'user' &&
      threads[threadIndex].messages.length === 1
    ) {
      threads[threadIndex].title = message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '');
    }

    await this.saveThreads(knowledgeBaseName, threads);
    return newMessage;
  }

  async updateMessage(
    knowledgeBaseName: string,
    threadId: string,
    messageId: string,
    content: string
  ): Promise<void> {
    const threads = await this.getThreads(knowledgeBaseName);
    const thread = threads.find((t) => t.id === threadId);

    if (!thread) {
      throw new Error(`Thread ${threadId} not found`);
    }

    const message = thread.messages.find((m) => m.id === messageId);
    if (!message) {
      throw new Error(`Message ${messageId} not found`);
    }

    message.content = content;
    thread.updatedAt = new Date().toISOString();

    await this.saveThreads(knowledgeBaseName, threads);
  }

  async deleteThread(knowledgeBaseName: string, threadId: string): Promise<void> {
    const threads = await this.getThreads(knowledgeBaseName);
    const filtered = threads.filter((t) => t.id !== threadId);
    await this.saveThreads(knowledgeBaseName, filtered);
  }

  private async saveThreads(knowledgeBaseName: string, threads: ChatThread[]): Promise<void> {
    this.ensureAgenticDir(knowledgeBaseName);
    const threadsPath = this.getThreadsPath(knowledgeBaseName);
    fs.writeFileSync(threadsPath, JSON.stringify(threads, null, 2));
  }
}

// Singleton
let chatStore: ChatStore | null = null;

export function getChatStore(): ChatStore {
  if (!chatStore) {
    chatStore = new ChatStore();
  }
  return chatStore;
}
