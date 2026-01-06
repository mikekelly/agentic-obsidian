import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { GitService, createGitService } from '../src/server/services/git.js';

const TEST_REPO_DIR = path.join(os.tmpdir(), 'agentic-obsidian-test-repo');

describe('GitService', () => {
  let gitService: GitService;

  beforeEach(async () => {
    // Clean up and create test directory
    if (fs.existsSync(TEST_REPO_DIR)) {
      fs.rmSync(TEST_REPO_DIR, { recursive: true });
    }
    fs.mkdirSync(TEST_REPO_DIR, { recursive: true });

    gitService = createGitService(TEST_REPO_DIR);
  });

  afterEach(() => {
    if (fs.existsSync(TEST_REPO_DIR)) {
      fs.rmSync(TEST_REPO_DIR, { recursive: true });
    }
  });

  describe('isRepo', () => {
    it('should return false for non-git directory', async () => {
      const isRepo = await gitService.isRepo();
      expect(isRepo).toBe(false);
    });

    it('should return true after initializing repo', async () => {
      await gitService.initRepo();
      const isRepo = await gitService.isRepo();
      expect(isRepo).toBe(true);
    });
  });

  describe('initRepo', () => {
    it('should initialize a git repository', async () => {
      await gitService.initRepo();

      const gitDir = path.join(TEST_REPO_DIR, '.git');
      expect(fs.existsSync(gitDir)).toBe(true);
    });

    it('should create initial commit', async () => {
      await gitService.initRepo();

      const log = await gitService.getLog();
      expect(log.length).toBeGreaterThan(0);
    });
  });

  describe('getStatus', () => {
    beforeEach(async () => {
      await gitService.initRepo();
    });

    it('should return empty array for clean repo', async () => {
      const status = await gitService.getStatus();
      expect(status).toEqual([]);
    });

    it('should detect untracked files', async () => {
      fs.writeFileSync(path.join(TEST_REPO_DIR, 'new-file.md'), 'test content');

      const status = await gitService.getStatus();
      expect(status.length).toBe(1);
      expect(status[0].path).toBe('new-file.md');
      expect(status[0].status).toBe('?');
    });

    it('should detect modified files', async () => {
      // Create and commit a file
      const filePath = path.join(TEST_REPO_DIR, 'test.md');
      fs.writeFileSync(filePath, 'initial content');
      await gitService.stageAll();
      await gitService.commit('Add test file');

      // Modify the file
      fs.writeFileSync(filePath, 'modified content');

      const status = await gitService.getStatus();
      expect(status.length).toBe(1);
      expect(status[0].path).toBe('test.md');
      expect(status[0].status).toBe('M');
    });

    it('should detect deleted files', async () => {
      // Create and commit a file
      const filePath = path.join(TEST_REPO_DIR, 'to-delete.md');
      fs.writeFileSync(filePath, 'content');
      await gitService.stageAll();
      await gitService.commit('Add file');

      // Delete the file
      fs.unlinkSync(filePath);

      const status = await gitService.getStatus();
      expect(status.length).toBe(1);
      expect(status[0].path).toBe('to-delete.md');
      expect(status[0].status).toBe('D');
    });
  });

  describe('staging and committing', () => {
    beforeEach(async () => {
      await gitService.initRepo();
    });

    it('should stage a single file', async () => {
      const filePath = path.join(TEST_REPO_DIR, 'staged.md');
      fs.writeFileSync(filePath, 'content');

      await gitService.stageFile('staged.md');
      await gitService.commit('Add staged file');

      const status = await gitService.getStatus();
      expect(status).toEqual([]);
    });

    it('should stage all files', async () => {
      fs.writeFileSync(path.join(TEST_REPO_DIR, 'file1.md'), 'content1');
      fs.writeFileSync(path.join(TEST_REPO_DIR, 'file2.md'), 'content2');

      await gitService.stageAll();
      await gitService.commit('Add multiple files');

      const status = await gitService.getStatus();
      expect(status).toEqual([]);
    });

    it('should create commit with message', async () => {
      fs.writeFileSync(path.join(TEST_REPO_DIR, 'test.md'), 'content');
      await gitService.stageAll();
      const commitHash = await gitService.commit('Test commit message');

      expect(commitHash).toBeTruthy();

      const log = await gitService.getLog(1);
      expect(log[0].message).toBe('Test commit message');
    });
  });

  describe('getLog', () => {
    beforeEach(async () => {
      await gitService.initRepo();
    });

    it('should return commit history', async () => {
      // Make a few commits
      fs.writeFileSync(path.join(TEST_REPO_DIR, 'file1.md'), 'content');
      await gitService.stageAll();
      await gitService.commit('First commit');

      fs.writeFileSync(path.join(TEST_REPO_DIR, 'file2.md'), 'content');
      await gitService.stageAll();
      await gitService.commit('Second commit');

      const log = await gitService.getLog();
      expect(log.length).toBeGreaterThanOrEqual(2);
    });

    it('should limit log results', async () => {
      // Make several commits
      for (let i = 0; i < 5; i++) {
        fs.writeFileSync(path.join(TEST_REPO_DIR, `file${i}.md`), 'content');
        await gitService.stageAll();
        await gitService.commit(`Commit ${i}`);
      }

      const log = await gitService.getLog(2);
      expect(log.length).toBe(2);
    });
  });
});
