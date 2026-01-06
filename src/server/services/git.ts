import simpleGit, { SimpleGit, StatusResult } from 'simple-git';
import type { FileChange } from '../../shared/types.js';

export class GitService {
  private git: SimpleGit;
  private repoPath: string;

  constructor(repoPath: string) {
    this.repoPath = repoPath;
    this.git = simpleGit(repoPath);
  }

  async isRepo(): Promise<boolean> {
    try {
      await this.git.status();
      return true;
    } catch {
      return false;
    }
  }

  async initRepo(): Promise<void> {
    await this.git.init();
    // Create initial commit if repo is empty
    const status = await this.git.status();
    if (status.files.length === 0) {
      // Create a .gitkeep file so we have something to commit
      const fs = await import('fs');
      const path = await import('path');
      const gitkeepPath = path.join(this.repoPath, '.gitkeep');
      if (!fs.existsSync(gitkeepPath)) {
        fs.writeFileSync(gitkeepPath, '');
      }
      await this.git.add('.gitkeep');
      await this.git.commit('Initial commit');
    }
  }

  async getStatus(): Promise<FileChange[]> {
    const status: StatusResult = await this.git.status();
    const changes: FileChange[] = [];

    // Modified files
    for (const file of status.modified) {
      changes.push({ path: file, status: 'M' });
    }

    // Deleted files
    for (const file of status.deleted) {
      changes.push({ path: file, status: 'D' });
    }

    // New files (staged)
    for (const file of status.created) {
      changes.push({ path: file, status: 'A' });
    }

    // Untracked files
    for (const file of status.not_added) {
      changes.push({ path: file, status: '?' });
    }

    return changes;
  }

  async stageFile(filePath: string): Promise<void> {
    await this.git.add(filePath);
  }

  async stageAll(): Promise<void> {
    await this.git.add('.');
  }

  async commit(message: string): Promise<string> {
    const result = await this.git.commit(message);
    return result.commit;
  }

  async getLog(limit = 10): Promise<Array<{ hash: string; message: string; date: string }>> {
    const log = await this.git.log({ maxCount: limit });
    return log.all.map((entry) => ({
      hash: entry.hash,
      message: entry.message,
      date: entry.date,
    }));
  }
}

export function createGitService(repoPath: string): GitService {
  return new GitService(repoPath);
}
