const extensionColors: Record<string, string> = {
  // documents
  pdf: '#e74c3c',
  doc: '#3498db',
  docx: '#3498db',
  xls: '#27ae60',
  xlsx: '#27ae60',
  ppt: '#e67e22',
  pptx: '#e67e22',
  txt: '#95a5a6',
  md: '#95a5a6',
  
  // images
  jpg: '#9b59b6',
  jpeg: '#9b59b6',
  png: '#9b59b6',
  gif: '#9b59b6',
  svg: '#9b59b6',
  webp: '#9b59b6',
  ico: '#9b59b6',
  bmp: '#9b59b6',
  
  // video
  mp4: '#e91e63',
  mkv: '#e91e63',
  avi: '#e91e63',
  mov: '#e91e63',
  wmv: '#e91e63',
  flv: '#e91e63',
  webm: '#e91e63',
  
  // audio
  mp3: '#ff9800',
  wav: '#ff9800',
  flac: '#ff9800',
  aac: '#ff9800',
  ogg: '#ff9800',
  m4a: '#ff9800',
  
  // archives
  zip: '#795548',
  rar: '#795548',
  '7z': '#795548',
  tar: '#795548',
  gz: '#795548',
  
  // code
  js: '#f1c40f',
  ts: '#3178c6',
  tsx: '#3178c6',
  jsx: '#61dafb',
  py: '#306998',
  rs: '#dea584',
  go: '#00add8',
  java: '#b07219',
  cpp: '#f34b7d',
  c: '#555555',
  cs: '#178600',
  html: '#e34c26',
  css: '#563d7c',
  json: '#292929',
  xml: '#0060ac',
  
  // executables
  exe: '#ff5722',
  dll: '#ff5722',
  msi: '#ff5722',
  
  // misc
  iso: '#607d8b',
  dmg: '#607d8b',
};

const folderColor = '#4a90d9';
const defaultFileColor = '#7f8c8d';

export function getColorForEntry(entry: { is_dir: boolean; extension?: string }): string {
  if (entry.is_dir) return folderColor;
  
  const ext = entry.extension?.toLowerCase();
  if (ext && extensionColors[ext]) {
    return extensionColors[ext];
  }
  
  return defaultFileColor;
}

export function getColorWithOpacity(color: string, opacity: number): string {
  // Convert hex to rgba
  const hex = color.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
