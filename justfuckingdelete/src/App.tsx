import { useEffect, useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Treemap } from './components/Treemap';
import { FileTree } from './components/FileTree';
import { FilePreview } from './components/FilePreview';
import { DriveSelect } from './components/DriveSelect';
import { ContextMenu } from './components/ContextMenu';
import { SplashScreen } from './components/SplashScreen';
import { useStore } from './hooks/useStore';
import { FileEntry, DriveInfo, ScanProgress } from './types';
import './App.css';

function App() {
  const store = useStore();
  const [showSplash, setShowSplash] = useState(true);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    path: string;
    isDir: boolean;
  } | null>(null);

  // Load drives on mount
  useEffect(() => {
    invoke<DriveInfo[]>('get_drives')
      .then(store.setDrives)
      .catch(console.error);
  }, []);

  // Listen for scan progress
  useEffect(() => {
    const unlisten = listen<ScanProgress>('scan-progress', (event) => {
      store.setScanProgress(event.payload.current_path);
    });

    return () => {
      unlisten.then(fn => fn());
    };
  }, []);

  // Scan drive
  const handleScanDrive = useCallback(async (drive: string) => {
    store.setSelectedDrive(drive);
    store.setIsScanning(true);
    store.setFileTree(null);
    store.setSelectedPaths(new Set());
    store.setScanProgress(`scanning ${drive}...`);

    try {
      const tree = await invoke<FileEntry>('scan_drive', { drive });
      store.setFileTree(tree);
      store.setScanProgress('');
    } catch (err) {
      console.error('Scan failed:', err);
      store.setScanProgress(`error: ${err}`);
    } finally {
      store.setIsScanning(false);
    }
  }, [store]);

  // Context menu handlers
  const handleContextMenu = useCallback((e: React.MouseEvent, path: string) => {
    const entry = findEntry(store.fileTree, path);
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      path,
      isDir: entry?.is_dir ?? false,
    });
  }, [store.fileTree]);

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleDeleted = useCallback(() => {
    // Rescan after deletion
    if (store.selectedDrive) {
      handleScanDrive(store.selectedDrive);
    }
  }, [store.selectedDrive, handleScanDrive]);

  // Get first selected path for preview
  const selectedPath = store.selectedPaths.size > 0 
    ? Array.from(store.selectedPaths)[0] 
    : null;

  return (
    <div className="app">
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      <header className="app-header">
        <h1 className="app-title">justfuckingdelete</h1>
        <DriveSelect
          drives={store.drives}
          selectedDrive={store.selectedDrive}
          onSelect={handleScanDrive}
          isScanning={store.isScanning}
        />
        {store.isScanning && (
          <div className="scan-progress">
            <div className="spinner" />
            <span>{store.scanProgress || 'scanning...'}</span>
          </div>
        )}
      </header>

      <main className="app-main">
        <div className="pane pane-treemap">
          <div className="pane-header">
            <span>treemap</span>
            {store.fileTree && (
              <span className="pane-subtitle">click to select, ctrl+click for multi</span>
            )}
          </div>
          <Treemap
            data={store.fileTree}
            selectedPaths={store.selectedPaths}
            onSelect={store.selectPath}
            onContextMenu={handleContextMenu}
          />
        </div>

        <div className="pane pane-tree">
          <div className="pane-header">
            <span>files</span>
          </div>
          <FileTree
            data={store.fileTree}
            selectedPaths={store.selectedPaths}
            expandedPaths={store.expandedPaths}
            onSelect={store.selectPath}
            onToggleExpand={store.toggleExpanded}
            onContextMenu={handleContextMenu}
          />
        </div>

        <div className="pane pane-preview">
          <div className="pane-header">
            <span>preview</span>
          </div>
          <FilePreview selectedPath={selectedPath} />
        </div>
      </main>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          path={contextMenu.path}
          isDir={contextMenu.isDir}
          onClose={handleCloseContextMenu}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}

// Helper to find entry in tree
function findEntry(tree: FileEntry | null, path: string): FileEntry | null {
  if (!tree) return null;
  if (tree.path === path) return tree;
  
  for (const child of tree.children) {
    const found = findEntry(child, path);
    if (found) return found;
  }
  
  return null;
}

export default App;
