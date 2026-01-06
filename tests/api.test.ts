import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import express from 'express';

const TEST_KB_DIR = path.join(os.tmpdir(), 'agentic-obsidian-api-test');

// Mock config module
vi.mock('../src/server/config.js', () => ({
  getKnowledgeBasesDir: () => TEST_KB_DIR,
  ensureKnowledgeBasesDir: (dir: string) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  },
  loadConfig: () => ({
    port: 3000,
    knowledgeBasesDir: TEST_KB_DIR,
  }),
}));

describe('API Routes', () => {
  let app: express.Express;

  beforeAll(async () => {
    // Set up test directory
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
    fs.mkdirSync(TEST_KB_DIR, { recursive: true });

    // Create express app with API routes
    const apiRoutes = (await import('../src/server/routes/api.js')).default;
    app = express();
    app.use(express.json());
    app.use('/api', apiRoutes);
  });

  afterAll(() => {
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
  });

  beforeEach(async () => {
    vi.resetModules();
  });

  describe('GET /api/knowledge-bases', () => {
    it('should return empty array when no knowledge bases exist', async () => {
      const response = await request(app).get('/api/knowledge-bases');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });
  });

  describe('POST /api/knowledge-bases', () => {
    afterEach(() => {
      // Clean up created knowledge bases
      const kbPath = path.join(TEST_KB_DIR, 'test-kb');
      if (fs.existsSync(kbPath)) {
        fs.rmSync(kbPath, { recursive: true });
      }
    });

    it('should create a new knowledge base', async () => {
      const response = await request(app)
        .post('/api/knowledge-bases')
        .send({ name: 'test-kb' });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('test-kb');
    });

    it('should return 400 if name is missing', async () => {
      const response = await request(app)
        .post('/api/knowledge-bases')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Name is required');
    });
  });

  describe('GET /api/knowledge-bases/:name', () => {
    it('should return 404 for non-existent knowledge base', async () => {
      const response = await request(app).get('/api/knowledge-bases/non-existent');

      expect(response.status).toBe(404);
    });

    it('should return knowledge base info', async () => {
      // Create a knowledge base first
      await request(app).post('/api/knowledge-bases').send({ name: 'info-test' });

      const response = await request(app).get('/api/knowledge-bases/info-test');

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('info-test');

      // Clean up
      fs.rmSync(path.join(TEST_KB_DIR, 'info-test'), { recursive: true });
    });
  });

  describe('File Routes', () => {
    const KB_NAME = 'file-routes-test';

    beforeEach(async () => {
      await request(app).post('/api/knowledge-bases').send({ name: KB_NAME });
    });

    afterEach(() => {
      const kbPath = path.join(TEST_KB_DIR, KB_NAME);
      if (fs.existsSync(kbPath)) {
        fs.rmSync(kbPath, { recursive: true });
      }
    });

    it('GET /api/knowledge-bases/:name/files should return file tree', async () => {
      const response = await request(app).get(`/api/knowledge-bases/${KB_NAME}/files`);

      expect(response.status).toBe(200);
      expect(response.body.name).toBe(KB_NAME);
      expect(response.body.type).toBe('directory');
    });

    it('GET /api/knowledge-bases/:name/files/* should return file content', async () => {
      // README.md is created by default
      const response = await request(app).get(
        `/api/knowledge-bases/${KB_NAME}/files/README.md`
      );

      expect(response.status).toBe(200);
      expect(response.body.content).toBeDefined();
    });

    it('GET /api/knowledge-bases/:name/files/* should return 404 for missing file', async () => {
      const response = await request(app).get(
        `/api/knowledge-bases/${KB_NAME}/files/non-existent.md`
      );

      expect(response.status).toBe(404);
    });
  });

  describe('Git Status Route', () => {
    const KB_NAME = 'git-status-test';

    beforeEach(async () => {
      await request(app).post('/api/knowledge-bases').send({ name: KB_NAME });
    });

    afterEach(() => {
      const kbPath = path.join(TEST_KB_DIR, KB_NAME);
      if (fs.existsSync(kbPath)) {
        fs.rmSync(kbPath, { recursive: true });
      }
    });

    it('GET /api/knowledge-bases/:name/git/status should return git status', async () => {
      const response = await request(app).get(`/api/knowledge-bases/${KB_NAME}/git/status`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Thread Routes', () => {
    const KB_NAME = 'thread-test';

    beforeEach(async () => {
      await request(app).post('/api/knowledge-bases').send({ name: KB_NAME });
    });

    afterEach(() => {
      const kbPath = path.join(TEST_KB_DIR, KB_NAME);
      if (fs.existsSync(kbPath)) {
        fs.rmSync(kbPath, { recursive: true });
      }
    });

    it('GET /api/knowledge-bases/:name/threads should return empty array', async () => {
      const response = await request(app).get(`/api/knowledge-bases/${KB_NAME}/threads`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('POST /api/knowledge-bases/:name/threads should create a thread', async () => {
      const response = await request(app)
        .post(`/api/knowledge-bases/${KB_NAME}/threads`)
        .send({ title: 'Test Thread' });

      expect(response.status).toBe(201);
      expect(response.body.title).toBe('Test Thread');
      expect(response.body.id).toBeDefined();
    });

    it('GET /api/knowledge-bases/:name/threads/:threadId should return thread', async () => {
      // Create a thread first
      const createResponse = await request(app)
        .post(`/api/knowledge-bases/${KB_NAME}/threads`)
        .send({ title: 'Get Test' });

      const threadId = createResponse.body.id;

      const response = await request(app).get(
        `/api/knowledge-bases/${KB_NAME}/threads/${threadId}`
      );

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(threadId);
    });

    it('DELETE /api/knowledge-bases/:name/threads/:threadId should delete thread', async () => {
      // Create a thread first
      const createResponse = await request(app)
        .post(`/api/knowledge-bases/${KB_NAME}/threads`)
        .send({ title: 'Delete Test' });

      const threadId = createResponse.body.id;

      const deleteResponse = await request(app).delete(
        `/api/knowledge-bases/${KB_NAME}/threads/${threadId}`
      );

      expect(deleteResponse.status).toBe(204);

      // Verify it's gone
      const getResponse = await request(app).get(
        `/api/knowledge-bases/${KB_NAME}/threads/${threadId}`
      );

      expect(getResponse.status).toBe(404);
    });
  });
});
