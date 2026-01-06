import React, { useState, useRef, useEffect } from 'react';
import type { ChatThread, ChatMessage, FileReference } from '../../shared/types';
import './ChatPane.css';

interface ChatPaneProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  onCreateThread: () => void;
  onDeleteThread: (threadId: string) => void;
  onSendMessage: (message: string) => void;
  onFileReferenceClick: (ref: FileReference) => void;
  isLoading: boolean;
  isConnected: boolean;
  error: string | null;
  streamingStatus: string | null;
  streamingText: string;
}

function parseFileReferences(content: string): Array<{ type: 'text' | 'fileRef'; value: string; ref?: FileReference }> {
  const parts: Array<{ type: 'text' | 'fileRef'; value: string; ref?: FileReference }> = [];
  const regex = /file:([^\s:]+):(\d+)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    // Add the file reference
    parts.push({
      type: 'fileRef',
      value: match[0],
      ref: { path: match[1], line: parseInt(match[2], 10) },
    });
    lastIndex = regex.lastIndex;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    parts.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return parts;
}

interface MessageContentProps {
  content: string;
  onFileReferenceClick: (ref: FileReference) => void;
}

function MessageContent({ content, onFileReferenceClick }: MessageContentProps) {
  const parts = parseFileReferences(content);

  return (
    <>
      {parts.map((part, index) => {
        if (part.type === 'fileRef' && part.ref) {
          return (
            <span
              key={index}
              className="file-reference"
              onClick={() => onFileReferenceClick(part.ref!)}
              title={`Open ${part.ref.path} at line ${part.ref.line}`}
            >
              {part.value}
            </span>
          );
        }
        return <span key={index}>{part.value}</span>;
      })}
    </>
  );
}

export default function ChatPane({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
  onSendMessage,
  onFileReferenceClick,
  isLoading,
  isConnected,
  error,
  streamingStatus,
  streamingText,
}: ChatPaneProps) {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim() && !isLoading) {
      onSendMessage(inputValue.trim());
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="chat-pane">
      {/* Thread tabs */}
      <div className="thread-tabs">
        <div className="tabs-scroll">
          {threads.map((thread) => (
            <div
              key={thread.id}
              className={`thread-tab ${thread.id === activeThreadId ? 'active' : ''}`}
              onClick={() => onSelectThread(thread.id)}
            >
              <span className="tab-title" title={thread.title}>
                {thread.title}
              </span>
              <button
                className="tab-close"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteThread(thread.id);
                }}
                title="Close thread"
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button className="new-thread-btn" onClick={onCreateThread} title="New thread">
          +
        </button>
      </div>

      {/* Chat content */}
      <div className="chat-content">
        {!activeThread ? (
          <div className="empty-chat">
            <p>No active thread</p>
            <button onClick={onCreateThread}>Start a new conversation</button>
          </div>
        ) : (
          <>
            <div className="messages">
              {activeThread.messages.length === 0 ? (
                <div className="empty-messages">
                  <p>Start a conversation with the AI agent</p>
                  <p className="hint">
                    The agent can read, write, and search files in your knowledge base.
                  </p>
                </div>
              ) : (
                activeThread.messages
                  .filter((message) => message.content && message.content.trim() !== '')
                  .map((message) => (
                    <div key={message.id} className={`message ${message.role}`}>
                      <div className="message-header">
                        <span className="message-role">
                          {message.role === 'user' ? 'You' : 'Agent'}
                        </span>
                        <span className="message-time">
                          {new Date(message.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="message-content">
                        <MessageContent
                          content={message.content}
                          onFileReferenceClick={onFileReferenceClick}
                        />
                      </div>
                    </div>
                  ))
              )}
              {isLoading && (
                <div className="message assistant loading">
                  <div className="message-header">
                    <span className="message-role">Agent</span>
                    <span className="thinking-label">{streamingStatus || 'thinking...'}</span>
                  </div>
                  <div className="message-content">
                    {streamingText ? (
                      <MessageContent
                        content={streamingText}
                        onFileReferenceClick={onFileReferenceClick}
                      />
                    ) : (
                      <span className="typing-indicator">
                        <span></span>
                        <span></span>
                        <span></span>
                      </span>
                    )}
                  </div>
                </div>
              )}
              {error && (
                <div className="chat-error">
                  <span className="error-icon">⚠</span>
                  <span className="error-message">{error}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form className="chat-input-form" onSubmit={handleSubmit}>
              <textarea
                ref={inputRef}
                className="chat-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isConnected
                    ? 'Type a message... (Enter to send, Shift+Enter for new line)'
                    : 'Connecting...'
                }
                disabled={!isConnected || isLoading}
                rows={1}
              />
              <button
                type="submit"
                className="send-button"
                disabled={!isConnected || isLoading || !inputValue.trim()}
              >
                Send
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
