import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import ChatPane from './components/ChatPane';
import FileViewer from './components/FileViewer';
import { useApi } from './hooks/useApi';
import { useWebSocket } from './hooks/useWebSocket';
import type { KnowledgeBase, FileTreeNode, FileChange, ChatThread, ChatMessage, FileReference, WSMessage, ChatResponsePayload, ChatStreamStatusPayload, ChatStreamDeltaPayload } from '../shared/types';

export default function App() {
  // Knowledge base state
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [selectedKb, setSelectedKb] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKbName, setNewKbName] = useState('');

  // File state
  const [fileTree, setFileTree] = useState<FileTreeNode | null>(null);
  const [gitChanges, setGitChanges] = useState<FileChange[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);

  // Chat state
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState<string>('');

  // API and WebSocket
  const api = useApi();
  const { isConnected, subscribe, sendChatMessage } = useWebSocket();

  // Load knowledge bases on mount
  useEffect(() => {
    api.listKnowledgeBases().then(setKnowledgeBases);
  }, []);

  // Load knowledge base data when selected
  useEffect(() => {
    if (!selectedKb) {
      setFileTree(null);
      setGitChanges([]);
      setThreads([]);
      setActiveThreadId(null);
      setSelectedFile(null);
      setFileContent(null);
      return;
    }

    // Load file tree
    api.getFileTree(selectedKb).then(setFileTree);

    // Load git status
    api.getGitStatus(selectedKb).then(setGitChanges);

    // Load chat threads
    api.getThreads(selectedKb).then((loadedThreads) => {
      setThreads(loadedThreads);
      if (loadedThreads.length > 0 && !activeThreadId) {
        setActiveThreadId(loadedThreads[0].id);
      }
    });
  }, [selectedKb]);

  // Poll for file tree and git status changes
  useEffect(() => {
    if (!selectedKb) return;

    const POLL_INTERVAL = 2000; // 2 seconds

    const pollUpdates = async () => {
      // Refresh file tree
      const newFileTree = await api.getFileTree(selectedKb);
      if (newFileTree) setFileTree(newFileTree);

      // Refresh git status
      const newGitChanges = await api.getGitStatus(selectedKb);
      setGitChanges(newGitChanges);
    };

    const intervalId = setInterval(pollUpdates, POLL_INTERVAL);

    return () => clearInterval(intervalId);
  }, [selectedKb, api]);

  // Load file content when selected
  useEffect(() => {
    if (!selectedKb || !selectedFile) {
      setFileContent(null);
      return;
    }

    api.getFileContent(selectedKb, selectedFile).then(setFileContent);
    setHighlightLine(null);
  }, [selectedKb, selectedFile]);

  // Poll for file content changes when a file is selected
  useEffect(() => {
    if (!selectedKb || !selectedFile) return;

    const POLL_INTERVAL = 2000; // 2 seconds

    const pollFileContent = async () => {
      const newContent = await api.getFileContent(selectedKb, selectedFile);
      if (newContent !== null) {
        setFileContent(newContent);
      }
    };

    const intervalId = setInterval(pollFileContent, POLL_INTERVAL);

    return () => clearInterval(intervalId);
  }, [selectedKb, selectedFile, api]);

  // Subscribe to WebSocket messages
  useEffect(() => {
    const unsubResponse = subscribe('chat:response', (message: WSMessage) => {
      const payload = message.payload as ChatResponsePayload;
      const isAssistantMessage = payload.message.role === 'assistant';

      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id === payload.threadId) {
            // Check if message already exists (user message acknowledgment)
            const exists = thread.messages.some((m) => m.id === payload.message.id);
            if (exists) return thread;
            return {
              ...thread,
              messages: [...thread.messages, payload.message],
              updatedAt: new Date().toISOString(),
            };
          }
          return thread;
        })
      );

      // Only clear loading state when we receive the assistant's response
      if (isAssistantMessage) {
        setStreamingStatus(null);
        setStreamingText('');
        setChatLoading(false);
      }
    });

    const unsubError = subscribe('chat:error', (message: WSMessage) => {
      const errorPayload = message.payload as { error: string };
      console.error('Chat error:', errorPayload.error);
      setChatError(errorPayload.error);
      setStreamingStatus(null);
      setStreamingText('');
      setChatLoading(false);
    });

    const unsubStatus = subscribe('chat:stream:status', (message: WSMessage) => {
      const payload = message.payload as ChatStreamStatusPayload;
      if (payload.threadId === activeThreadId) {
        setStreamingStatus(payload.status);
      }
    });

    const unsubDelta = subscribe('chat:stream:delta', (message: WSMessage) => {
      const payload = message.payload as ChatStreamDeltaPayload;
      if (payload.threadId === activeThreadId) {
        setStreamingText((prev) => prev + payload.delta);
      }
    });

    const unsubEnd = subscribe('chat:stream:end', (message: WSMessage) => {
      // Stream ended, waiting for final response
      setStreamingStatus('Finishing up...');
    });

    return () => {
      unsubResponse();
      unsubError();
      unsubStatus();
      unsubDelta();
      unsubEnd();
    };
  }, [subscribe, activeThreadId]);

  // Handlers
  const handleCreateKnowledgeBase = async () => {
    if (!newKbName.trim()) return;

    const kb = await api.createKnowledgeBase(newKbName.trim());
    if (kb) {
      setKnowledgeBases((prev) => [...prev, kb]);
      setSelectedKb(kb.name);
      setNewKbName('');
      setShowCreateModal(false);
    }
  };

  const handleSelectFile = useCallback((path: string) => {
    setSelectedFile(path);
    setHighlightLine(null);
  }, []);

  const handleCreateThread = async () => {
    if (!selectedKb) return;

    const thread = await api.createThread(selectedKb);
    if (thread) {
      setThreads((prev) => [...prev, thread]);
      setActiveThreadId(thread.id);
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!selectedKb) return;

    const success = await api.deleteThread(selectedKb, threadId);
    if (success) {
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      if (activeThreadId === threadId) {
        setActiveThreadId(threads.find((t) => t.id !== threadId)?.id || null);
      }
    }
  };

  const handleSendMessage = (message: string) => {
    if (!selectedKb || !activeThreadId) return;

    setChatError(null); // Clear any previous error
    setChatLoading(true);
    sendChatMessage(activeThreadId, selectedKb, message);
  };

  const handleFileReferenceClick = useCallback((ref: FileReference) => {
    setSelectedFile(ref.path);
    if (ref.line) {
      setHighlightLine(ref.line);
    }
  }, []);

  // Render welcome screen if no knowledge bases
  if (knowledgeBases.length === 0 && !api.loading) {
    return (
      <div className="app">
        <div className="welcome-screen">
          <h2>Welcome to Agentic Obsidian</h2>
          <p>
            Create your first knowledge base to start collaborating with AI on your notes and
            documents.
          </p>
          <button onClick={() => setShowCreateModal(true)}>Create Knowledge Base</button>
        </div>

        {showCreateModal && (
          <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <h3>Create Knowledge Base</h3>
              <input
                type="text"
                placeholder="Knowledge base name"
                value={newKbName}
                onChange={(e) => setNewKbName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateKnowledgeBase()}
                autoFocus
              />
              <div className="modal-actions">
                <button className="secondary" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button className="primary" onClick={handleCreateKnowledgeBase}>
                  Create
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app">
      {/* Header */}
      <div className="app-header">
        <div className="app-title">Agentic Obsidian</div>
        <div className="kb-selector">
          <select
            value={selectedKb || ''}
            onChange={(e) => setSelectedKb(e.target.value || null)}
          >
            <option value="">Select knowledge base...</option>
            {knowledgeBases.map((kb) => (
              <option key={kb.name} value={kb.name}>
                {kb.name}
              </option>
            ))}
          </select>
          <button onClick={() => setShowCreateModal(true)}>+ New</button>
        </div>
      </div>

      {/* Main content */}
      <div className="app-main">
        {selectedKb ? (
          <div className="pane-container">
            <Sidebar
              fileTree={fileTree}
              gitChanges={gitChanges}
              selectedFile={selectedFile}
              onSelectFile={handleSelectFile}
              loading={api.loading}
            />
            <ChatPane
              threads={threads}
              activeThreadId={activeThreadId}
              onSelectThread={setActiveThreadId}
              onCreateThread={handleCreateThread}
              onDeleteThread={handleDeleteThread}
              onSendMessage={handleSendMessage}
              onFileReferenceClick={handleFileReferenceClick}
              isLoading={chatLoading}
              isConnected={isConnected}
              error={chatError}
              streamingStatus={streamingStatus}
              streamingText={streamingText}
            />
            <FileViewer
              filePath={selectedFile}
              content={fileContent}
              highlightLine={highlightLine}
              loading={api.loading}
            />
          </div>
        ) : (
          <div className="welcome-screen">
            <h2>Select a Knowledge Base</h2>
            <p>Choose a knowledge base from the dropdown above to get started.</p>
          </div>
        )}
      </div>

      {/* Create modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Create Knowledge Base</h3>
            <input
              type="text"
              placeholder="Knowledge base name"
              value={newKbName}
              onChange={(e) => setNewKbName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateKnowledgeBase()}
              autoFocus
            />
            <div className="modal-actions">
              <button className="secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button className="primary" onClick={handleCreateKnowledgeBase}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
