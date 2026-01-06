import fs from 'fs';
import path from 'path';
import type { KnowledgeBase, FileTreeNode, FileChange } from '../../shared/types.js';
import { GitService, createGitService } from './git.js';
import { getKnowledgeBasesDir, ensureKnowledgeBasesDir } from '../config.js';

export class KnowledgeBaseService {
  private basePath: string;
  private gitServices: Map<string, GitService> = new Map();

  constructor() {
    this.basePath = getKnowledgeBasesDir();
    ensureKnowledgeBasesDir(this.basePath);
  }

  private getKnowledgeBasePath(name: string): string {
    return path.join(this.basePath, name);
  }

  private getGitService(name: string): GitService {
    if (!this.gitServices.has(name)) {
      const kbPath = this.getKnowledgeBasePath(name);
      this.gitServices.set(name, createGitService(kbPath));
    }
    return this.gitServices.get(name)!;
  }

  async listKnowledgeBases(): Promise<KnowledgeBase[]> {
    if (!fs.existsSync(this.basePath)) {
      return [];
    }

    const entries = fs.readdirSync(this.basePath, { withFileTypes: true });
    const knowledgeBases: KnowledgeBase[] = [];

    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        const kbPath = path.join(this.basePath, entry.name);
        const stat = fs.statSync(kbPath);
        const gitService = this.getGitService(entry.name);

        // Only include if it's a git repo
        if (await gitService.isRepo()) {
          knowledgeBases.push({
            name: entry.name,
            path: kbPath,
            createdAt: stat.birthtime.toISOString(),
          });
        }
      }
    }

    return knowledgeBases;
  }

  async createKnowledgeBase(name: string): Promise<KnowledgeBase> {
    const kbPath = this.getKnowledgeBasePath(name);

    if (fs.existsSync(kbPath)) {
      throw new Error(`Knowledge base "${name}" already exists`);
    }

    fs.mkdirSync(kbPath, { recursive: true });

    // Initialize git repo
    const gitService = this.getGitService(name);
    await gitService.initRepo();

    // Create initial README.md
    const readmePath = path.join(kbPath, 'README.md');
    fs.writeFileSync(readmePath, `# ${name}\n\nWelcome to your knowledge base.\n`);
    await gitService.stageAll();
    await gitService.commit('Initial knowledge base setup');

    return {
      name,
      path: kbPath,
      createdAt: new Date().toISOString(),
    };
  }

  async getKnowledgeBase(name: string): Promise<KnowledgeBase | null> {
    const kbPath = this.getKnowledgeBasePath(name);

    if (!fs.existsSync(kbPath)) {
      return null;
    }

    const stat = fs.statSync(kbPath);
    return {
      name,
      path: kbPath,
      createdAt: stat.birthtime.toISOString(),
    };
  }

  async getFileTree(name: string): Promise<FileTreeNode> {
    const kbPath = this.getKnowledgeBasePath(name);

    if (!fs.existsSync(kbPath)) {
      throw new Error(`Knowledge base "${name}" not found`);
    }

    return this.buildFileTree(kbPath, name);
  }

  private buildFileTree(dirPath: string, name: string, relativePath = ''): FileTreeNode {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const children: FileTreeNode[] = [];

    for (const entry of entries) {
      // Skip hidden files and .git directory
      if (entry.name.startsWith('.')) continue;

      const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        children.push(this.buildFileTree(fullPath, name, entryRelativePath));
      } else {
        children.push({
          name: entry.name,
          path: entryRelativePath,
          type: 'file',
        });
      }
    }

    // Sort: directories first, then alphabetically
    children.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    return {
      name: relativePath ? path.basename(dirPath) : name,
      path: relativePath || '.',
      type: 'directory',
      children,
    };
  }

  async getGitStatus(name: string): Promise<FileChange[]> {
    const gitService = this.getGitService(name);
    return gitService.getStatus();
  }

  async getFileContent(name: string, filePath: string): Promise<string> {
    const kbPath = this.getKnowledgeBasePath(name);
    const fullPath = path.join(kbPath, filePath);

    // Security check: ensure the path is within the knowledge base
    const resolvedPath = path.resolve(fullPath);
    const resolvedBase = path.resolve(kbPath);
    if (!resolvedPath.startsWith(resolvedBase)) {
      throw new Error('Invalid file path');
    }

    if (!fs.existsSync(fullPath)) {
      throw new Error('File not found');
    }

    return fs.readFileSync(fullPath, 'utf-8');
  }

  async writeFile(name: string, filePath: string, content: string): Promise<void> {
    const kbPath = this.getKnowledgeBasePath(name);
    const fullPath = path.join(kbPath, filePath);

    // Security check: ensure the path is within the knowledge base
    const resolvedPath = path.resolve(fullPath);
    const resolvedBase = path.resolve(kbPath);
    if (!resolvedPath.startsWith(resolvedBase)) {
      throw new Error('Invalid file path');
    }

    // Ensure directory exists
    const dirPath = path.dirname(fullPath);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    fs.writeFileSync(fullPath, content);
  }

  async deleteFile(name: string, filePath: string): Promise<void> {
    const kbPath = this.getKnowledgeBasePath(name);
    const fullPath = path.join(kbPath, filePath);

    // Security check
    const resolvedPath = path.resolve(fullPath);
    const resolvedBase = path.resolve(kbPath);
    if (!resolvedPath.startsWith(resolvedBase)) {
      throw new Error('Invalid file path');
    }

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  getAbsolutePath(name: string): string {
    return this.getKnowledgeBasePath(name);
  }
}

// Singleton instance
let knowledgeBaseService: KnowledgeBaseService | null = null;

export function getKnowledgeBaseService(): KnowledgeBaseService {
  if (!knowledgeBaseService) {
    knowledgeBaseService = new KnowledgeBaseService();
  }
  return knowledgeBaseService;
}
