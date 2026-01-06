import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRoutes from './routes/api.js';
import { setupWebSocket } from './websocket.js';
import { loadConfig, ensureKnowledgeBasesDir } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  const config = loadConfig();

  // Ensure knowledge bases directory exists
  ensureKnowledgeBasesDir(config.knowledgeBasesDir);

  // Middleware
  app.use(express.json());

  // API routes
  app.use('/api', apiRoutes);

  // Serve static files in production
  // __dirname is dist/server, so we go up one level to dist, then into client
  const clientDistPath = path.join(__dirname, '..', 'client');
  app.use(express.static(clientDistPath));

  // SPA fallback
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });

  return app;
}

export function startServer(port?: number) {
  const config = loadConfig();
  const serverPort = port || config.port;

  const app = createApp();
  const server = createServer(app);

  // Setup WebSocket
  setupWebSocket(server);

  server.listen(serverPort, () => {
    console.log(`🚀 Agentic Obsidian server running at http://localhost:${serverPort}`);
    console.log(`📁 Knowledge bases directory: ${config.knowledgeBasesDir}`);
  });

  return server;
}

// Start server if run directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}
