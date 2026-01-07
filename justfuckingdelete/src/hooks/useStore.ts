import { useState, useCallback } from 'react';
import { FileEntry, DriveInfo } from '../types';

export interface AppStore {
  drives: DriveInfo[];
  setDrives: (drives: DriveInfo[]) => void;
  selectedDrive: string | null;
  setSelectedDrive: (drive: string | null) => void;
  fileTree: FileEntry | null;
  setFileTree: (tree: FileEntry | null) => void;
  selectedPaths: Set<string>;
  setSelectedPaths: (paths: Set<string>) => void;
  selectPath: (path: string, multi?: boolean) => void;
  isScanning: boolean;
  setIsScanning: (scanning: boolean) => void;
  scanProgress: string;
  setScanProgress: (progress: string) => void;
  expandedPaths: Set<string>;
  toggleExpanded: (path: string) => void;
}

export function useStore(): AppStore {
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [selectedDrive, setSelectedDrive] = useState<string | null>(null);
  const [fileTree, setFileTree] = useState<FileEntry | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState('');
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());

  const selectPath = useCallback((path: string, multi = false) => {
    setSelectedPaths(prev => {
      const next = new Set(multi ? prev : []);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const toggleExpanded = useCallback((path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  return {
    drives,
    setDrives,
    selectedDrive,
    setSelectedDrive,
    fileTree,
    setFileTree,
    selectedPaths,
    setSelectedPaths,
    selectPath,
    isScanning,
    setIsScanning,
    scanProgress,
    setScanProgress,
    expandedPaths,
    toggleExpanded,
  };
}
