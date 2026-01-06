import React, { useEffect, useState } from 'react';
import { marked } from 'marked';
import './FileViewer.css';

interface FileViewerProps {
  filePath: string | null;
  content: string | null;
  highlightLine: number | null;
  loading: boolean;
}

export default function FileViewer({ filePath, content, highlightLine, loading }: FileViewerProps) {
  const [renderedContent, setRenderedContent] = useState<string>('');

  const isMarkdown = filePath?.endsWith('.md');

  useEffect(() => {
    if (content && isMarkdown) {
      // Configure marked for safe rendering
      marked.setOptions({
        breaks: true,
        gfm: true,
      });
      setRenderedContent(marked.parse(content) as string);
    }
  }, [content, isMarkdown]);

  useEffect(() => {
    // Scroll to highlighted line
    if (highlightLine && !isMarkdown) {
      const lineElement = document.getElementById(`line-${highlightLine}`);
      lineElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightLine, isMarkdown]);

  if (!filePath) {
    return (
      <div className="file-viewer">
        <div className="empty-viewer">
          <p>Select a file to view its contents</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="file-viewer">
        <div className="viewer-header">
          <span className="file-name">{filePath}</span>
        </div>
        <div className="viewer-content">
          <div className="loading">Loading...</div>
        </div>
      </div>
    );
  }

  if (content === null) {
    return (
      <div className="file-viewer">
        <div className="viewer-header">
          <span className="file-name">{filePath}</span>
        </div>
        <div className="viewer-content">
          <div className="error">Failed to load file</div>
        </div>
      </div>
    );
  }

  return (
    <div className="file-viewer">
      <div className="viewer-header">
        <span className="file-name">{filePath}</span>
        <span className="file-badge">{isMarkdown ? 'Markdown' : 'Plain Text'}</span>
      </div>
      <div className="viewer-content">
        {isMarkdown ? (
          <div
            className="markdown-content"
            dangerouslySetInnerHTML={{ __html: renderedContent }}
          />
        ) : (
          <div className="code-content">
            <table className="code-table">
              <tbody>
                {content.split('\n').map((line, index) => {
                  const lineNum = index + 1;
                  const isHighlighted = lineNum === highlightLine;
                  return (
                    <tr
                      key={lineNum}
                      id={`line-${lineNum}`}
                      className={isHighlighted ? 'highlighted' : ''}
                    >
                      <td className="line-number">{lineNum}</td>
                      <td className="line-content">
                        <pre>{line || ' '}</pre>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
