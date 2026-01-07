import { useState, useCallback, useRef, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface ContextMenuProps {
  x: number;
  y: number;
  path: string;
  isDir: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function ContextMenu({ x, y, path, isDir: _isDir, onClose, onDeleted }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  const handleShowInExplorer = useCallback(async () => {
    try {
      await invoke('show_in_explorer', { path });
      onClose();
    } catch (err) {
      console.error('Failed to show in explorer:', err);
    }
  }, [path, onClose]);

  const handleDeleteRecycle = useCallback(async () => {
    setLoading('recycle');
    try {
      await invoke('delete_to_recycle', { paths: [path] });
      onDeleted();
      onClose();
    } catch (err) {
      console.error('Failed to delete:', err);
      alert(`Failed to delete: ${err}`);
    }
    setLoading(null);
  }, [path, onClose, onDeleted]);

  const handleDeletePermanent = useCallback(async () => {
    const confirmed = window.confirm(
      `permanently delete "${path.split('\\').pop()}"?\n\nthis cannot be undone.`
    );
    if (!confirmed) return;

    setLoading('permanent');
    try {
      await invoke('delete_permanently', { paths: [path] });
      onDeleted();
      onClose();
    } catch (err) {
      console.error('Failed to delete:', err);
      alert(`Failed to delete: ${err}`);
    }
    setLoading(null);
  }, [path, onClose, onDeleted]);

  // Adjust position to stay within viewport
  const [adjustedPos, setAdjustedPos] = useState({ x, y });
  
  useEffect(() => {
    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      const newX = x + rect.width > window.innerWidth ? x - rect.width : x;
      const newY = y + rect.height > window.innerHeight ? y - rect.height : y;
      setAdjustedPos({ x: Math.max(0, newX), y: Math.max(0, newY) });
    }
  }, [x, y]);

  return (
    <div 
      ref={menuRef}
      className="context-menu"
      style={{ left: adjustedPos.x, top: adjustedPos.y }}
    >
      <button 
        className="context-menu-item"
        onClick={handleShowInExplorer}
      >
        <span className="menu-icon">📂</span>
        show in explorer
      </button>
      <div className="context-menu-divider" />
      <button 
        className="context-menu-item"
        onClick={handleDeleteRecycle}
        disabled={loading !== null}
      >
        <span className="menu-icon">🗑️</span>
        {loading === 'recycle' ? 'deleting...' : 'delete (recycle bin)'}
      </button>
      <button 
        className="context-menu-item danger"
        onClick={handleDeletePermanent}
        disabled={loading !== null}
      >
        <span className="menu-icon">⚠️</span>
        {loading === 'permanent' ? 'deleting...' : 'delete (forever)'}
      </button>
    </div>
  );
}
