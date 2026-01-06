import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';

const TEST_KB_DIR = path.join(os.tmpdir(), 'agentic-obsidian-tools-test');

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

describe('Agent Tools', () => {
  const KB_NAME = 'tools-test-kb';
  const KB_PATH = path.join(TEST_KB_DIR, KB_NAME);

  beforeEach(async () => {
    // Clean up and create test directory
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
    fs.mkdirSync(KB_PATH, { recursive: true });

    // Reset module cache
    vi.resetModules();
  });

  afterEach(() => {
    if (fs.existsSync(TEST_KB_DIR)) {
      fs.rmSync(TEST_KB_DIR, { recursive: true });
    }
  });

  describe('readFileTool', () => {
    it('should read file contents', async () => {
      // Create a test file
      fs.writeFileSync(path.join(KB_PATH, 'test.md'), 'Hello World');

      const { readFileTool } = await import('../src/server/agent/tools.js');
      const result = await readFileTool.execute({ path: 'test.md' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toBe('Hello World');
    });

    it('should return file reference', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'ref-test.md'), 'content');

      const { readFileTool } = await import('../src/server/agent/tools.js');
      const result = await readFileTool.execute({ path: 'ref-test.md' }, KB_NAME);

      expect(result.fileReferences).toBeDefined();
      expect(result.fileReferences![0].path).toBe('ref-test.md');
    });

    it('should return error for missing file', async () => {
      const { readFileTool } = await import('../src/server/agent/tools.js');
      const result = await readFileTool.execute({ path: 'missing.md' }, KB_NAME);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('writeFileTool', () => {
    it('should write new file', async () => {
      const { writeFileTool } = await import('../src/server/agent/tools.js');
      const result = await writeFileTool.execute(
        { path: 'new-file.md', content: 'New content' },
        KB_NAME
      );

      expect(result.success).toBe(true);
      expect(fs.readFileSync(path.join(KB_PATH, 'new-file.md'), 'utf-8')).toBe('New content');
    });

    it('should create nested directories', async () => {
      const { writeFileTool } = await import('../src/server/agent/tools.js');
      await writeFileTool.execute(
        { path: 'deep/nested/file.md', content: 'nested content' },
        KB_NAME
      );

      expect(fs.existsSync(path.join(KB_PATH, 'deep', 'nested', 'file.md'))).toBe(true);
    });

    it('should return file reference', async () => {
      const { writeFileTool } = await import('../src/server/agent/tools.js');
      const result = await writeFileTool.execute(
        { path: 'write-ref.md', content: 'content' },
        KB_NAME
      );

      expect(result.fileReferences).toBeDefined();
      expect(result.fileReferences![0].path).toBe('write-ref.md');
    });
  });

  describe('listFilesTool', () => {
    it('should list files in root directory', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'file1.md'), 'content');
      fs.writeFileSync(path.join(KB_PATH, 'file2.md'), 'content');

      const { listFilesTool } = await import('../src/server/agent/tools.js');
      const result = await listFilesTool.execute({ path: '.' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toContain('file1.md');
      expect(result.result).toContain('file2.md');
    });

    it('should list files in subdirectory', async () => {
      fs.mkdirSync(path.join(KB_PATH, 'subdir'));
      fs.writeFileSync(path.join(KB_PATH, 'subdir', 'nested.md'), 'content');

      const { listFilesTool } = await import('../src/server/agent/tools.js');
      const result = await listFilesTool.execute({ path: 'subdir' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toContain('nested.md');
    });

    it('should return error for non-existent directory', async () => {
      const { listFilesTool } = await import('../src/server/agent/tools.js');
      const result = await listFilesTool.execute({ path: 'non-existent' }, KB_NAME);

      expect(result.success).toBe(false);
    });
  });

  describe('deleteFileTool', () => {
    it('should delete existing file', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'to-delete.md'), 'content');

      const { deleteFileTool } = await import('../src/server/agent/tools.js');
      const result = await deleteFileTool.execute({ path: 'to-delete.md' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(fs.existsSync(path.join(KB_PATH, 'to-delete.md'))).toBe(false);
    });

    it('should not error on missing file', async () => {
      const { deleteFileTool } = await import('../src/server/agent/tools.js');
      const result = await deleteFileTool.execute({ path: 'missing.md' }, KB_NAME);

      expect(result.success).toBe(true);
    });
  });

  describe('searchFilesTool', () => {
    it('should find matching content', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'search1.md'), 'Hello World');
      fs.writeFileSync(path.join(KB_PATH, 'search2.md'), 'Goodbye World');

      const { searchFilesTool } = await import('../src/server/agent/tools.js');
      const result = await searchFilesTool.execute({ query: 'World' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toContain('search1.md');
      expect(result.result).toContain('search2.md');
    });

    it('should return file references with line numbers', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'lines.md'), 'Line 1\nSearch here\nLine 3');

      const { searchFilesTool } = await import('../src/server/agent/tools.js');
      const result = await searchFilesTool.execute({ query: 'Search' }, KB_NAME);

      expect(result.fileReferences).toBeDefined();
      expect(result.fileReferences![0].line).toBe(2);
    });

    it('should be case insensitive', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'case.md'), 'UPPERCASE');

      const { searchFilesTool } = await import('../src/server/agent/tools.js');
      const result = await searchFilesTool.execute({ query: 'uppercase' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toContain('case.md');
    });

    it('should return no matches message', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'no-match.md'), 'content');

      const { searchFilesTool } = await import('../src/server/agent/tools.js');
      const result = await searchFilesTool.execute({ query: 'nonexistent' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toBe('No matches found');
    });
  });

  describe('getToolsForClaude', () => {
    it('should return properly formatted tools', async () => {
      const { getToolsForClaude } = await import('../src/server/agent/tools.js');
      const tools = getToolsForClaude();

      expect(tools.length).toBeGreaterThan(0);
      tools.forEach((tool) => {
        expect(tool).toHaveProperty('name');
        expect(tool).toHaveProperty('description');
        expect(tool).toHaveProperty('input_schema');
        expect(tool.input_schema).toHaveProperty('type', 'object');
      });
    });
  });

  describe('executeTool', () => {
    it('should execute named tool', async () => {
      fs.writeFileSync(path.join(KB_PATH, 'exec-test.md'), 'test content');

      const { executeTool } = await import('../src/server/agent/tools.js');
      const result = await executeTool('read_file', { path: 'exec-test.md' }, KB_NAME);

      expect(result.success).toBe(true);
      expect(result.result).toBe('test content');
    });

    it('should return error for unknown tool', async () => {
      const { executeTool } = await import('../src/server/agent/tools.js');
      const result = await executeTool('unknown_tool', {}, KB_NAME);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown tool');
    });
  });
});
