import fs from 'fs';
import path from 'path';
import { getKnowledgeBaseService } from '../services/knowledgeBase.js';
import type { FileReference } from '../../shared/types.js';

// Tool definitions for the Claude agent
export interface ToolResult {
  success: boolean;
  result?: string;
  error?: string;
  fileReferences?: FileReference[];
}

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, { type: string; description: string; required?: boolean }>;
  execute: (params: Record<string, unknown>, knowledgeBaseName: string) => Promise<ToolResult>;
}

export const readFileTool: Tool = {
  name: 'read_file',
  description: 'Read the contents of a file in the knowledge base',
  parameters: {
    path: {
      type: 'string',
      description: 'The path to the file relative to the knowledge base root',
      required: true,
    },
  },
  async execute(params, knowledgeBaseName) {
    const filePath = params.path as string;
    const kbService = getKnowledgeBaseService();

    try {
      const content = await kbService.getFileContent(knowledgeBaseName, filePath);
      return {
        success: true,
        result: content,
        fileReferences: [{ path: filePath }],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};

export const writeFileTool: Tool = {
  name: 'write_file',
  description: 'Write content to a file in the knowledge base. Creates the file if it does not exist.',
  parameters: {
    path: {
      type: 'string',
      description: 'The path to the file relative to the knowledge base root',
      required: true,
    },
    content: {
      type: 'string',
      description: 'The content to write to the file',
      required: true,
    },
  },
  async execute(params, knowledgeBaseName) {
    const filePath = params.path as string;
    const content = params.content as string;
    const kbService = getKnowledgeBaseService();

    try {
      await kbService.writeFile(knowledgeBaseName, filePath, content);
      return {
        success: true,
        result: `Successfully wrote to ${filePath}`,
        fileReferences: [{ path: filePath }],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};

export const listFilesTool: Tool = {
  name: 'list_files',
  description: 'List all files in the knowledge base or a specific directory',
  parameters: {
    path: {
      type: 'string',
      description: 'The directory path relative to the knowledge base root. Use "." for root.',
      required: false,
    },
  },
  async execute(params, knowledgeBaseName) {
    const dirPath = (params.path as string) || '.';
    const kbService = getKnowledgeBaseService();

    try {
      const fileTree = await kbService.getFileTree(knowledgeBaseName);

      // Navigate to the specified path
      const parts = dirPath === '.' ? [] : dirPath.split('/');
      let current = fileTree;

      for (const part of parts) {
        const child = current.children?.find((c) => c.name === part && c.type === 'directory');
        if (!child) {
          return {
            success: false,
            error: `Directory not found: ${dirPath}`,
          };
        }
        current = child;
      }

      // Format the output
      const formatTree = (node: typeof fileTree, indent = ''): string => {
        let result = '';
        if (node.children) {
          for (const child of node.children) {
            const icon = child.type === 'directory' ? '📁' : '📄';
            result += `${indent}${icon} ${child.name}\n`;
            if (child.type === 'directory' && child.children) {
              result += formatTree(child, indent + '  ');
            }
          }
        }
        return result;
      };

      return {
        success: true,
        result: formatTree(current) || '(empty directory)',
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};

export const deleteFileTool: Tool = {
  name: 'delete_file',
  description: 'Delete a file from the knowledge base',
  parameters: {
    path: {
      type: 'string',
      description: 'The path to the file relative to the knowledge base root',
      required: true,
    },
  },
  async execute(params, knowledgeBaseName) {
    const filePath = params.path as string;
    const kbService = getKnowledgeBaseService();

    try {
      await kbService.deleteFile(knowledgeBaseName, filePath);
      return {
        success: true,
        result: `Successfully deleted ${filePath}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};

export const searchFilesTool: Tool = {
  name: 'search_files',
  description: 'Search for files containing specific text in the knowledge base',
  parameters: {
    query: {
      type: 'string',
      description: 'The text to search for',
      required: true,
    },
  },
  async execute(params, knowledgeBaseName) {
    const query = (params.query as string).toLowerCase();
    const kbService = getKnowledgeBaseService();
    const kbPath = kbService.getAbsolutePath(knowledgeBaseName);

    try {
      const results: { path: string; line: number; content: string }[] = [];

      const searchDir = (dirPath: string, relativePath = '') => {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });

        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;

          const fullPath = path.join(dirPath, entry.name);
          const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;

          if (entry.isDirectory()) {
            searchDir(fullPath, entryRelativePath);
          } else if (entry.name.endsWith('.md')) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const lines = content.split('\n');

            lines.forEach((line, index) => {
              if (line.toLowerCase().includes(query)) {
                results.push({
                  path: entryRelativePath,
                  line: index + 1,
                  content: line.trim().slice(0, 100),
                });
              }
            });
          }
        }
      };

      searchDir(kbPath);

      if (results.length === 0) {
        return {
          success: true,
          result: 'No matches found',
        };
      }

      const fileReferences: FileReference[] = results.map((r) => ({
        path: r.path,
        line: r.line,
      }));

      const formatted = results
        .slice(0, 20) // Limit results
        .map((r) => `${r.path}:${r.line}: ${r.content}`)
        .join('\n');

      return {
        success: true,
        result: `Found ${results.length} matches:\n${formatted}${results.length > 20 ? '\n...(truncated)' : ''}`,
        fileReferences,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};

export const allTools: Tool[] = [
  readFileTool,
  writeFileTool,
  listFilesTool,
  deleteFileTool,
  searchFilesTool,
];

export function getToolsForClaude() {
  return allTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: {
      type: 'object' as const,
      properties: Object.fromEntries(
        Object.entries(tool.parameters).map(([key, value]) => [
          key,
          { type: value.type, description: value.description },
        ])
      ),
      required: Object.entries(tool.parameters)
        .filter(([, value]) => value.required)
        .map(([key]) => key),
    },
  }));
}

export async function executeTool(
  toolName: string,
  params: Record<string, unknown>,
  knowledgeBaseName: string
): Promise<ToolResult> {
  const tool = allTools.find((t) => t.name === toolName);
  if (!tool) {
    return {
      success: false,
      error: `Unknown tool: ${toolName}`,
    };
  }
  return tool.execute(params, knowledgeBaseName);
}
