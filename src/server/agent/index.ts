import Anthropic from '@anthropic-ai/sdk';
import { getToolsForClaude, executeTool, type ToolResult } from './tools.js';
import type { ChatMessage, FileReference } from '../../shared/types.js';
import { loadConfig } from '../config.js';

const SYSTEM_PROMPT = `You are an AI assistant helping users manage and develop their Obsidian-compatible knowledge base.

Your capabilities:
- Read, write, and manage markdown files in the knowledge base
- Search for content across files
- Help organize and structure knowledge
- Answer questions based on the knowledge base contents

When referencing files, always use the format: \`[[filename]]\` for wiki-style links or \`file:path/to/file.md:line\` for specific line references that the user can click to view the file.

Guidelines:
- Be concise and helpful
- When creating or modifying files, use proper markdown formatting
- Suggest organization improvements when appropriate
- Always confirm before making significant changes
- Use wiki-style links ([[filename]]) when referencing other notes in the knowledge base`;

interface AgentResponse {
  content: string;
  fileReferences: FileReference[];
}

export class Agent {
  private client: Anthropic;
  private conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  private knowledgeBaseName: string;

  constructor(knowledgeBaseName: string, apiKey?: string) {
    this.knowledgeBaseName = knowledgeBaseName;
    const config = loadConfig();
    const key = apiKey || config.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

    if (!key) {
      throw new Error('Anthropic API key is required. Set ANTHROPIC_API_KEY environment variable or configure it in the config file.');
    }

    this.client = new Anthropic({ apiKey: key });
  }

  async chat(userMessage: string): Promise<AgentResponse> {
    this.conversationHistory.push({ role: 'user', content: userMessage });

    const allFileReferences: FileReference[] = [];

    try {
      let response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        tools: getToolsForClaude(),
        messages: this.conversationHistory.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      // Handle tool use loop
      while (response.stop_reason === 'tool_use') {
        const toolUseBlocks = response.content.filter(
          (block): block is Anthropic.Messages.ToolUseBlock => block.type === 'tool_use'
        );

        const toolResults: Array<{
          type: 'tool_result';
          tool_use_id: string;
          content: string;
        }> = [];

        for (const toolUse of toolUseBlocks) {
          const result: ToolResult = await executeTool(
            toolUse.name,
            toolUse.input as Record<string, unknown>,
            this.knowledgeBaseName
          );

          if (result.fileReferences) {
            allFileReferences.push(...result.fileReferences);
          }

          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: result.success
              ? result.result || 'Success'
              : `Error: ${result.error}`,
          });
        }

        // Add assistant message with tool use
        const assistantContent = response.content
          .map((block) => {
            if (block.type === 'text') return block.text;
            if (block.type === 'tool_use')
              return `[Using tool: ${block.name}]`;
            return '';
          })
          .join('\n');

        this.conversationHistory.push({
          role: 'assistant',
          content: assistantContent,
        });

        // Add tool results as user message
        this.conversationHistory.push({
          role: 'user',
          content: toolResults.map((r) => r.content).join('\n'),
        });

        // Continue the conversation
        response = await this.client.messages.create({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          tools: getToolsForClaude(),
          messages: this.conversationHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });
      }

      // Extract final text response
      const finalContent = response.content
        .filter((block): block is Anthropic.Messages.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('\n');

      this.conversationHistory.push({ role: 'assistant', content: finalContent });

      // Parse file references from the response
      const fileRefRegex = /file:([^\s:]+):(\d+)/g;
      let match;
      while ((match = fileRefRegex.exec(finalContent)) !== null) {
        allFileReferences.push({
          path: match[1],
          line: parseInt(match[2], 10),
        });
      }

      return {
        content: finalContent,
        fileReferences: allFileReferences,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      throw new Error(`Agent error: ${errorMessage}`);
    }
  }

  loadHistory(messages: ChatMessage[]): void {
    this.conversationHistory = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
  }

  clearHistory(): void {
    this.conversationHistory = [];
  }
}

// Agent instances per thread
const agentInstances = new Map<string, Agent>();

export function getAgent(threadId: string, knowledgeBaseName: string): Agent {
  if (!agentInstances.has(threadId)) {
    agentInstances.set(threadId, new Agent(knowledgeBaseName));
  }
  return agentInstances.get(threadId)!;
}

export function removeAgent(threadId: string): void {
  agentInstances.delete(threadId);
}
