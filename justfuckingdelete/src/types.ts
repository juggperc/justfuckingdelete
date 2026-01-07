export interface FileEntry {
  id: string;
  path: string;
  name: string;
  size: number;
  is_dir: boolean;
  children: FileEntry[];
  extension?: string;
  modified?: number;
}

export interface DriveInfo {
  letter: string;
  total_size: number;
  free_size: number;
  label: string;
}

export interface ScanProgress {
  scanned: number;
  total_size: number;
  current_path: string;
}

export interface TreemapRect {
  x: number;
  y: number;
  width: number;
  height: number;
  entry: FileEntry;
  depth: number;
}
