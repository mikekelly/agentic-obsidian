import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { getAgent, removeAgent } from './agent/index.js';
import { getChatStore } from './services/chatStore.js';
import type { WSMessage, ChatRequestPayload, ChatResponsePayload, ChatStreamPayload } from '../shared/types.js';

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

    // Get agent response
    const agentResponse = await agent.chat(message);

    // Only save and send if there's actual content
    if (agentResponse.content && agentResponse.content.trim() !== '') {
      // Save assistant message
      const assistantMessage = await chatStore.addMessage(knowledgeBaseName, threadId, {
        role: 'assistant',
        content: agentResponse.content,
        fileReferences: agentResponse.fileReferences,
      });

      // Send response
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
