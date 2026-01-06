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
- Use wiki-style links ([[filename]]) when referencing other notes in the knowledge base

IMPORTANT: After using any tools, you MUST always provide a text response to the user summarizing what you did or found. Never end a conversation with only tool calls - always follow up with a helpful message.`;

interface AgentResponse {
  content: string;
  fileReferences: FileReference[];
}

type StreamCallback = (event: StreamEvent) => void;

export interface StreamEvent {
  type: 'status' | 'text_delta' | 'tool_use' | 'done' | 'error';
  content?: string;
  toolName?: string;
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

  async chatWithStreaming(userMessage: string, onStream: StreamCallback): Promise<AgentResponse> {
    this.conversationHistory.push({ role: 'user', content: userMessage });

    const allFileReferences: FileReference[] = [];
    let fullResponse = '';

    try {
      onStream({ type: 'status', content: 'Thinking...' });

      let continueLoop = true;

      while (continueLoop) {
        const stream = this.client.messages.stream({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          tools: getToolsForClaude(),
          messages: this.conversationHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });

        let currentTextContent = '';
        const toolUseBlocks: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];
        let hasToolUse = false;

        // Process the stream
        for await (const event of stream) {
          if (event.type === 'content_block_start') {
            if (event.content_block.type === 'tool_use') {
              hasToolUse = true;
              onStream({ type: 'tool_use', toolName: event.content_block.name });
            }
          } else if (event.type === 'content_block_delta') {
            if (event.delta.type === 'text_delta') {
              currentTextContent += event.delta.text;
              onStream({ type: 'text_delta', content: event.delta.text });
            }
          }
        }

        // Get the final message
        const finalMessage = await stream.finalMessage();

        // Extract tool use blocks
        for (const block of finalMessage.content) {
          if (block.type === 'tool_use') {
            toolUseBlocks.push({
              id: block.id,
              name: block.name,
              input: block.input as Record<string, unknown>,
            });
          }
        }

        // If there are tool calls, execute them
        if (finalMessage.stop_reason === 'tool_use' && toolUseBlocks.length > 0) {
          const toolResults: Array<{
            type: 'tool_result';
            tool_use_id: string;
            content: string;
          }> = [];

          for (const toolUse of toolUseBlocks) {
            onStream({ type: 'status', content: `Running ${toolUse.name}...` });

            const result: ToolResult = await executeTool(
              toolUse.name,
              toolUse.input,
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

          // Add assistant message with tool use to history
          const assistantContent = finalMessage.content
            .map((block) => {
              if (block.type === 'text') return block.text;
              if (block.type === 'tool_use') return `[Using tool: ${block.name}]`;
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

          onStream({ type: 'status', content: 'Processing results...' });

          // Continue the loop to get the final response
        } else {
          // No more tool calls, we're done
          fullResponse = currentTextContent;
          continueLoop = false;
        }
      }

      this.conversationHistory.push({ role: 'assistant', content: fullResponse });

      // Parse file references from the response
      const fileRefRegex = /file:([^\s:]+):(\d+)/g;
      let match;
      while ((match = fileRefRegex.exec(fullResponse)) !== null) {
        allFileReferences.push({
          path: match[1],
          line: parseInt(match[2], 10),
        });
      }

      onStream({ type: 'done' });

      return {
        content: fullResponse,
        fileReferences: allFileReferences,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      onStream({ type: 'error', content: errorMessage });
      throw new Error(`Agent error: ${errorMessage}`);
    }
  }

  // Keep the non-streaming version for backwards compatibility
  async chat(userMessage: string): Promise<AgentResponse> {
    return this.chatWithStreaming(userMessage, () => {});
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
