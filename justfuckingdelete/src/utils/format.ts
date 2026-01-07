export function formatSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIdx = 0;

  while (size >= 1024 && unitIdx < units.length - 1) {
    size /= 1024;
    unitIdx++;
  }

  if (unitIdx === 0) {
    return `${bytes} ${units[0]}`;
  }
  
  return `${size.toFixed(2)} ${units[unitIdx]}`;
}

export function formatDate(timestamp?: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp * 1000);
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
}

export function getFileIcon(entry: { is_dir: boolean; extension?: string }): string {
  if (entry.is_dir) return '📁';
  
  const ext = entry.extension?.toLowerCase();
  const icons: Record<string, string> = {
    pdf: '📕',
    doc: '📘', docx: '📘',
    xls: '📗', xlsx: '📗',
    ppt: '📙', pptx: '📙',
    txt: '📄', md: '📝',
    jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', svg: '🖼️', webp: '🖼️',
    mp4: '🎬', mkv: '🎬', avi: '🎬', mov: '🎬',
    mp3: '🎵', wav: '🎵', flac: '🎵',
    zip: '📦', rar: '📦', '7z': '📦',
    exe: '⚙️', dll: '⚙️',
    js: '📜', ts: '📜', py: '🐍', rs: '🦀',
  };
  
  return ext && icons[ext] ? icons[ext] : '📄';
}
