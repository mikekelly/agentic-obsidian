import React, { useState } from 'react';
import type { FileTreeNode, FileChange } from '../../shared/types';
import './Sidebar.css';

interface SidebarProps {
  fileTree: FileTreeNode | null;
  gitChanges: FileChange[];
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
  loading: boolean;
}

function getStatusIcon(status: FileChange['status']): string {
  switch (status) {
    case 'M':
      return 'M';
    case 'A':
      return 'A';
    case 'D':
      return 'D';
    case '?':
      return '?';
    default:
      return '';
  }
}

function getStatusClass(status: FileChange['status']): string {
  switch (status) {
    case 'M':
      return 'modified';
    case 'A':
      return 'added';
    case 'D':
      return 'deleted';
    case '?':
      return 'untracked';
    default:
      return '';
  }
}

interface TreeNodeProps {
  node: FileTreeNode;
  depth: number;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
  expandedDirs: Set<string>;
  toggleDir: (path: string) => void;
}

function TreeNode({ node, depth, selectedFile, onSelectFile, expandedDirs, toggleDir }: TreeNodeProps) {
  const isExpanded = expandedDirs.has(node.path);
  const isSelected = selectedFile === node.path;

  if (node.type === 'directory') {
    return (
      <div className="tree-node">
        <div
          className={`tree-item directory ${isExpanded ? 'expanded' : ''}`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => toggleDir(node.path)}
        >
          <span className="tree-icon">{isExpanded ? '▼' : '▶'}</span>
          <span className="tree-name">{node.name}</span>
        </div>
        {isExpanded && node.children && (
          <div className="tree-children">
            {node.children.map((child) => (
              <TreeNode
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedFile={selectedFile}
                onSelectFile={onSelectFile}
                expandedDirs={expandedDirs}
                toggleDir={toggleDir}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`tree-item file ${isSelected ? 'selected' : ''}`}
      style={{ paddingLeft: `${depth * 16 + 8}px` }}
      onClick={() => onSelectFile(node.path)}
    >
      <span className="tree-icon">📄</span>
      <span className="tree-name">{node.name}</span>
    </div>
  );
}

export default function Sidebar({
  fileTree,
  gitChanges,
  selectedFile,
  onSelectFile,
  loading,
}: SidebarProps) {
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set(['.']));

  const toggleDir = (path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  return (
    <div className="sidebar">
      {/* Uncommitted Changes Section */}
      <div className="sidebar-section">
        <div className="section-header">
          <span>Uncommitted Changes</span>
          <span className="change-count">{gitChanges.length}</span>
        </div>
        <div className="changes-list">
          {gitChanges.length === 0 ? (
            <div className="empty-message">No uncommitted changes</div>
          ) : (
            gitChanges.map((change) => (
              <div
                key={change.path}
                className={`change-item ${selectedFile === change.path ? 'selected' : ''}`}
                onClick={() => onSelectFile(change.path)}
              >
                <span className={`status-icon ${getStatusClass(change.status)}`}>
                  [{getStatusIcon(change.status)}]
                </span>
                <span className="file-path" title={change.path}>
                  {change.path}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* File Tree Section */}
      <div className="sidebar-section file-tree-section">
        <div className="section-header">Files</div>
        <div className="file-tree">
          {loading ? (
            <div className="loading">Loading...</div>
          ) : fileTree ? (
            fileTree.children?.map((child) => (
              <TreeNode
                key={child.path}
                node={child}
                depth={0}
                selectedFile={selectedFile}
                onSelectFile={onSelectFile}
                expandedDirs={expandedDirs}
                toggleDir={toggleDir}
              />
            ))
          ) : (
            <div className="empty-message">No files</div>
          )}
        </div>
      </div>
    </div>
  );
}
