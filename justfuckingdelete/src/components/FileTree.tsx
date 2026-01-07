import { memo, useCallback } from 'react';
import { FileEntry } from '../types';
import { formatSize } from '../utils/format';
import { getFileIcon } from '../utils/format';

interface FileTreeProps {
  data: FileEntry | null;
  selectedPaths: Set<string>;
  expandedPaths: Set<string>;
  onSelect: (path: string, multi: boolean) => void;
  onToggleExpand: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string) => void;
}

export function FileTree({ 
  data, 
  selectedPaths, 
  expandedPaths,
  onSelect, 
  onToggleExpand,
  onContextMenu 
}: FileTreeProps) {
  if (!data) {
    return (
      <div className="file-tree-empty">
        <p>select a drive to scan</p>
      </div>
    );
  }

  return (
    <div className="file-tree">
      <FileTreeNode
        entry={data}
        depth={0}
        selectedPaths={selectedPaths}
        expandedPaths={expandedPaths}
        onSelect={onSelect}
        onToggleExpand={onToggleExpand}
        onContextMenu={onContextMenu}
      />
    </div>
  );
}

interface FileTreeNodeProps {
  entry: FileEntry;
  depth: number;
  selectedPaths: Set<string>;
  expandedPaths: Set<string>;
  onSelect: (path: string, multi: boolean) => void;
  onToggleExpand: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string) => void;
}

const FileTreeNode = memo(function FileTreeNode({
  entry,
  depth,
  selectedPaths,
  expandedPaths,
  onSelect,
  onToggleExpand,
  onContextMenu,
}: FileTreeNodeProps) {
  const isSelected = selectedPaths.has(entry.path);
  const isExpanded = expandedPaths.has(entry.path);
  const hasChildren = entry.is_dir && entry.children.length > 0;

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(entry.path, e.ctrlKey || e.metaKey);
  }, [entry.path, onSelect]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (entry.is_dir) {
      onToggleExpand(entry.path);
    }
  }, [entry.path, entry.is_dir, onToggleExpand]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onContextMenu(e, entry.path);
  }, [entry.path, onContextMenu]);

  const handleExpandClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleExpand(entry.path);
  }, [entry.path, onToggleExpand]);

  // Sort children by size
  const sortedChildren = entry.children
    .slice()
    .sort((a, b) => b.size - a.size);

  return (
    <div className="tree-node">
      <div
        className={`tree-node-content ${isSelected ? 'selected' : ''}`}
        style={{ paddingLeft: depth * 16 + 4 }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      >
        {hasChildren ? (
          <button 
            className="tree-expand-btn"
            onClick={handleExpandClick}
          >
            {isExpanded ? '▼' : '▶'}
          </button>
        ) : (
          <span className="tree-expand-placeholder" />
        )}
        <span className="tree-icon">{getFileIcon(entry)}</span>
        <span className="tree-name">{entry.name}</span>
        <span className="tree-size">{formatSize(entry.size)}</span>
      </div>
      {hasChildren && isExpanded && (
        <div className="tree-children">
          {sortedChildren.map((child) => (
            <FileTreeNode
              key={child.path}
              entry={child}
              depth={depth + 1}
              selectedPaths={selectedPaths}
              expandedPaths={expandedPaths}
              onSelect={onSelect}
              onToggleExpand={onToggleExpand}
              onContextMenu={onContextMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
});
