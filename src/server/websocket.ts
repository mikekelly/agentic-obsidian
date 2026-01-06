import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { getAgent, removeAgent, type StreamEvent } from './agent/index.js';
import { getChatStore } from './services/chatStore.js';
import type { WSMessage, ChatRequestPayload, ChatResponsePayload, ChatStreamStatusPayload, ChatStreamDeltaPayload } from '../shared/types.js';

const chatStore = getChatStore();

export function setupWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    console.log('WebSocket client connected');

    ws.on('message', async (data: Buffer) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());
        await handleMessage(ws, message, wss);
      } catch (error) {
        console.error('WebSocket message error:', error);
        sendError(ws, 'Invalid message format');
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return wss;
}

async function handleMessage(ws: WebSocket, message: WSMessage, wss: WebSocketServer): Promise<void> {
  switch (message.type) {
    case 'chat:message':
      await handleChatMessage(ws, message.payload as ChatRequestPayload, wss);
      break;
    default:
      sendError(ws, `Unknown message type: ${message.type}`);
  }
}

async function handleChatMessage(
  ws: WebSocket,
  payload: ChatRequestPayload,
  _wss: WebSocketServer
): Promise<void> {
  const { threadId, message, knowledgeBaseName } = payload;

  try {
    // Save user message
    const userMessage = await chatStore.addMessage(knowledgeBaseName, threadId, {
      role: 'user',
      content: message,
    });

    // Send acknowledgment
    const userResponse: WSMessage = {
      type: 'chat:response',
      threadId,
      payload: {
        threadId,
        message: userMessage,
      } as ChatResponsePayload,
    };
    ws.send(JSON.stringify(userResponse));

    // Get or create agent for this thread
    const agent = getAgent(threadId, knowledgeBaseName);

    // Load conversation history
    const thread = await chatStore.getThread(knowledgeBaseName, threadId);
    if (thread && thread.messages.length > 1) {
      // Load all messages except the last one (which we just added)
      agent.loadHistory(thread.messages.slice(0, -1));
    }

    // Stream callback to send status updates to client
    const onStream = (event: StreamEvent) => {
      if (event.type === 'status') {
        const statusMsg: WSMessage = {
          type: 'chat:stream:status',
          threadId,
          payload: {
            threadId,
            status: event.content || '',
            toolName: event.toolName,
          } as ChatStreamStatusPayload,
        };
        ws.send(JSON.stringify(statusMsg));
      } else if (event.type === 'tool_use') {
        const statusMsg: WSMessage = {
          type: 'chat:stream:status',
          threadId,
          payload: {
            threadId,
            status: `Using ${event.toolName}...`,
            toolName: event.toolName,
          } as ChatStreamStatusPayload,
        };
        ws.send(JSON.stringify(statusMsg));
      } else if (event.type === 'text_delta') {
        const deltaMsg: WSMessage = {
          type: 'chat:stream:delta',
          threadId,
          payload: {
            threadId,
            delta: event.content || '',
          } as ChatStreamDeltaPayload,
        };
        ws.send(JSON.stringify(deltaMsg));
      } else if (event.type === 'done') {
        const endMsg: WSMessage = {
          type: 'chat:stream:end',
          threadId,
          payload: { threadId },
        };
        ws.send(JSON.stringify(endMsg));
      } else if (event.type === 'error') {
        sendError(ws, event.content || 'Unknown error', threadId);
      }
    };

    // Get agent response with streaming
    const agentResponse = await agent.chatWithStreaming(message, onStream);

    // Only save and send if there's actual content
    if (agentResponse.content && agentResponse.content.trim() !== '') {
      // Save assistant message
      const assistantMessage = await chatStore.addMessage(knowledgeBaseName, threadId, {
        role: 'assistant',
        content: agentResponse.content,
        fileReferences: agentResponse.fileReferences,
      });

      // Send final response
      const response: WSMessage = {
        type: 'chat:response',
        threadId,
        payload: {
          threadId,
          message: assistantMessage,
        } as ChatResponsePayload,
      };
      ws.send(JSON.stringify(response));
    } else {
      // Agent returned empty response - send error
      sendError(ws, 'Agent returned empty response', threadId);
    }
  } catch (error) {
    console.error('Chat error:', error);
    sendError(ws, error instanceof Error ? error.message : 'Unknown error', threadId);
  }
}

function sendError(ws: WebSocket, error: string, threadId?: string): void {
  const message: WSMessage = {
    type: 'chat:error',
    threadId,
    payload: { error },
  };
  ws.send(JSON.stringify(message));
}

// Broadcast to all connected clients
export function broadcast(wss: WebSocketServer, message: WSMessage): void {
  const data = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}
