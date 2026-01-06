import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

const TEST_KB_DIR = path.join(os.tmpdir(), 'agentic-obsidian-test-kbs');

// Mock the config module to use our test directory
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

describe('KnowledgeBaseService', () => {
  beforeEach(async () => {
    // Clean up test directory
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
    fs.mkdirSync(TEST_KB_DIR, { recursive: true });

    // Reset module cache to get fresh instances
    vi.resetModules();
  });

  afterEach(() => {
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
  });

  describe('listKnowledgeBases', () => {
    it('should return empty array when no knowledge bases exist', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      const kbs = await service.listKnowledgeBases();
      expect(kbs).toEqual([]);
    });

    it('should list existing knowledge bases', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      // Create a knowledge base
      await service.createKnowledgeBase('test-kb');

      const kbs = await service.listKnowledgeBases();
      expect(kbs.length).toBe(1);
      expect(kbs[0].name).toBe('test-kb');
    });
  });

  describe('createKnowledgeBase', () => {
    it('should create a new knowledge base', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      const kb = await service.createKnowledgeBase('my-notes');

      expect(kb.name).toBe('my-notes');
      expect(fs.existsSync(path.join(TEST_KB_DIR, 'my-notes'))).toBe(true);
    });

    it('should initialize git repo for new knowledge base', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('git-test');

      const gitDir = path.join(TEST_KB_DIR, 'git-test', '.git');
      expect(fs.existsSync(gitDir)).toBe(true);
    });

    it('should create README.md in new knowledge base', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('with-readme');

      const readmePath = path.join(TEST_KB_DIR, 'with-readme', 'README.md');
      expect(fs.existsSync(readmePath)).toBe(true);
    });

    it('should throw error if knowledge base already exists', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('duplicate');

      await expect(service.createKnowledgeBase('duplicate')).rejects.toThrow(
        'Knowledge base "duplicate" already exists'
      );
    });
  });

  describe('getKnowledgeBase', () => {
    it('should return null for non-existent knowledge base', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      const kb = await service.getKnowledgeBase('non-existent');
      expect(kb).toBeNull();
    });

    it('should return knowledge base info', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('get-test');

      const kb = await service.getKnowledgeBase('get-test');
      expect(kb).not.toBeNull();
      expect(kb?.name).toBe('get-test');
    });
  });

  describe('getFileTree', () => {
    it('should return file tree structure', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('tree-test');

      // Add some files
      const kbPath = path.join(TEST_KB_DIR, 'tree-test');
      fs.writeFileSync(path.join(kbPath, 'note1.md'), 'content');
      fs.mkdirSync(path.join(kbPath, 'folder'));
      fs.writeFileSync(path.join(kbPath, 'folder', 'note2.md'), 'content');

      const tree = await service.getFileTree('tree-test');

      expect(tree.name).toBe('tree-test');
      expect(tree.type).toBe('directory');
      expect(tree.children).toBeDefined();
      expect(tree.children!.length).toBeGreaterThan(0);
    });

    it('should sort directories before files', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('sort-test');

      const kbPath = path.join(TEST_KB_DIR, 'sort-test');
      fs.writeFileSync(path.join(kbPath, 'zfile.md'), 'content');
      fs.mkdirSync(path.join(kbPath, 'afolder'));

      const tree = await service.getFileTree('sort-test');

      // First should be folder, then files
      const children = tree.children!;
      const firstDir = children.findIndex((c) => c.type === 'directory');
      const firstFile = children.findIndex((c) => c.type === 'file');

      if (firstDir !== -1 && firstFile !== -1) {
        expect(firstDir).toBeLessThan(firstFile);
      }
    });
  });

  describe('file operations', () => {
    it('should read file content', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('read-test');
      await service.writeFile('read-test', 'test.md', 'Hello World');

      const content = await service.getFileContent('read-test', 'test.md');
      expect(content).toBe('Hello World');
    });

    it('should write file content', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('write-test');
      await service.writeFile('write-test', 'new-file.md', 'New content');

      const filePath = path.join(TEST_KB_DIR, 'write-test', 'new-file.md');
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.readFileSync(filePath, 'utf-8')).toBe('New content');
    });

    it('should create directories when writing nested files', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('nested-test');
      await service.writeFile('nested-test', 'deep/nested/file.md', 'content');

      const filePath = path.join(TEST_KB_DIR, 'nested-test', 'deep', 'nested', 'file.md');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should delete files', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('delete-test');
      await service.writeFile('delete-test', 'to-delete.md', 'content');
      await service.deleteFile('delete-test', 'to-delete.md');

      const filePath = path.join(TEST_KB_DIR, 'delete-test', 'to-delete.md');
      expect(fs.existsSync(filePath)).toBe(false);
    });

    it('should prevent path traversal attacks', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('security-test');

      await expect(
        service.getFileContent('security-test', '../../../etc/passwd')
      ).rejects.toThrow('Invalid file path');

      await expect(
        service.writeFile('security-test', '../../../tmp/evil.md', 'evil')
      ).rejects.toThrow('Invalid file path');
    });
  });

  describe('git status', () => {
    it('should return git status for knowledge base', async () => {
      const { getKnowledgeBaseService } = await import('../src/server/services/knowledgeBase.js');
      const service = getKnowledgeBaseService();

      await service.createKnowledgeBase('status-test');

      // Add an uncommitted file
      const kbPath = path.join(TEST_KB_DIR, 'status-test');
      fs.writeFileSync(path.join(kbPath, 'uncommitted.md'), 'content');

      const status = await service.getGitStatus('status-test');
      expect(status.length).toBeGreaterThan(0);
      expect(status.some((s) => s.path === 'uncommitted.md')).toBe(true);
    });
  });
});
