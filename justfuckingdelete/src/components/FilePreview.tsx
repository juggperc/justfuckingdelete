import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { formatSize, formatDate, getFileIcon } from '../utils/format';

interface FilePreviewProps {
  selectedPath: string | null;
}

interface FileInfo {
  path: string;
  name: string;
  size: number;
  is_dir: boolean;
  extension?: string;
  modified?: number;
}

export function FilePreview({ selectedPath }: FilePreviewProps) {
  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedPath) {
      setFileInfo(null);
      setPreview('');
      return;
    }

    setLoading(true);

    // Load file info
    invoke<FileInfo | null>('get_file_info', { path: selectedPath })
      .then((info) => {
        setFileInfo(info);
      })
      .catch(console.error);

    // Load preview content
    invoke<string>('read_file_preview', { path: selectedPath })
      .then((content) => {
        setPreview(content);
      })
      .catch((err) => {
        setPreview(`[error loading preview: ${err}]`);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedPath]);

  if (!selectedPath) {
    return (
      <div className="file-preview-empty">
        <p>select a file to preview</p>
      </div>
    );
  }

  const isImage = fileInfo?.extension && 
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'ico', 'svg'].includes(
      fileInfo.extension.toLowerCase()
    );

  return (
    <div className="file-preview">
      <div className="preview-header">
        <span className="preview-icon">{fileInfo ? getFileIcon(fileInfo) : '📄'}</span>
        <div className="preview-info">
          <div className="preview-name">{fileInfo?.name || 'loading...'}</div>
          <div className="preview-meta">
            {fileInfo && (
              <>
                <span>{formatSize(fileInfo.size)}</span>
                <span className="meta-separator">•</span>
                <span>{formatDate(fileInfo.modified)}</span>
                {fileInfo.extension && (
                  <>
                    <span className="meta-separator">•</span>
                    <span>.{fileInfo.extension}</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="preview-content">
        {loading ? (
          <div className="preview-loading">loading...</div>
        ) : isImage ? (
          <div className="preview-image">
            <img src={`file://${selectedPath}`} alt={fileInfo?.name} />
          </div>
        ) : fileInfo?.is_dir ? (
          <div className="preview-folder">
            <p>📁 folder</p>
            <p className="preview-path">{selectedPath}</p>
          </div>
        ) : (
          <pre className="preview-text">{preview}</pre>
        )}
      </div>
    </div>
  );
}
