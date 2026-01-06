import { useState, useCallback } from 'react';
import type { KnowledgeBase, FileTreeNode, FileChange, ChatThread } from '../../shared/types';

const API_BASE = '/api';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export function useApi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  // Knowledge Bases
  const listKnowledgeBases = useCallback(async (): Promise<KnowledgeBase[]> => {
    setLoading(true);
    setError(null);
    try {
      return await fetchJson<KnowledgeBase[]>('/knowledge-bases');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch knowledge bases');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const createKnowledgeBase = useCallback(async (name: string): Promise<KnowledgeBase | null> => {
    setLoading(true);
    setError(null);
    try {
      return await fetchJson<KnowledgeBase>('/knowledge-bases', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create knowledge base');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Files
  const getFileTree = useCallback(async (kbName: string): Promise<FileTreeNode | null> => {
    setLoading(true);
    setError(null);
    try {
      return await fetchJson<FileTreeNode>(`/knowledge-bases/${encodeURIComponent(kbName)}/files`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch file tree');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const getFileContent = useCallback(
    async (kbName: string, filePath: string): Promise<string | null> => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchJson<{ content: string }>(
          `/knowledge-bases/${encodeURIComponent(kbName)}/files/${filePath}`
        );
        return result.content;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch file content');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Git
  const getGitStatus = useCallback(async (kbName: string): Promise<FileChange[]> => {
    setLoading(true);
    setError(null);
    try {
      return await fetchJson<FileChange[]>(
        `/knowledge-bases/${encodeURIComponent(kbName)}/git/status`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch git status');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // Chat Threads
  const getThreads = useCallback(async (kbName: string): Promise<ChatThread[]> => {
    setLoading(true);
    setError(null);
    try {
      return await fetchJson<ChatThread[]>(
        `/knowledge-bases/${encodeURIComponent(kbName)}/threads`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch threads');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const createThread = useCallback(
    async (kbName: string, title?: string): Promise<ChatThread | null> => {
      setLoading(true);
      setError(null);
      try {
        return await fetchJson<ChatThread>(
          `/knowledge-bases/${encodeURIComponent(kbName)}/threads`,
          {
            method: 'POST',
            body: JSON.stringify({ title }),
          }
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to create thread');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getThread = useCallback(
    async (kbName: string, threadId: string): Promise<ChatThread | null> => {
      setLoading(true);
      setError(null);
      try {
        return await fetchJson<ChatThread>(
          `/knowledge-bases/${encodeURIComponent(kbName)}/threads/${threadId}`
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch thread');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const deleteThread = useCallback(async (kbName: string, threadId: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await fetchJson(`/knowledge-bases/${encodeURIComponent(kbName)}/threads/${threadId}`, {
        method: 'DELETE',
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete thread');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    clearError,
    listKnowledgeBases,
    createKnowledgeBase,
    getFileTree,
    getFileContent,
    getGitStatus,
    getThreads,
    createThread,
    getThread,
    deleteThread,
  };
}
