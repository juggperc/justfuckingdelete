import { DriveInfo } from '../types';
import { formatSize } from '../utils/format';

interface DriveSelectProps {
  drives: DriveInfo[];
  selectedDrive: string | null;
  onSelect: (drive: string) => void;
  isScanning: boolean;
}

export function DriveSelect({ drives, selectedDrive, onSelect, isScanning }: DriveSelectProps) {
  return (
    <div className="drive-select">
      {drives.map((drive) => {
        const usedPercent = ((drive.total_size - drive.free_size) / drive.total_size) * 100;
        const isSelected = selectedDrive === drive.letter;
        
        return (
          <button
            key={drive.letter}
            className={`drive-item ${isSelected ? 'selected' : ''}`}
            onClick={() => onSelect(drive.letter)}
            disabled={isScanning}
            title={`${drive.label || 'Local Disk'} (${drive.letter})`}
          >
            <div className="drive-letter">{drive.letter}</div>
            <div className="drive-info">
              <div className="drive-label">
                {drive.label || 'local disk'}
              </div>
              <div className="drive-bar">
                <div 
                  className="drive-bar-fill"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>
              <div className="drive-sizes">
                <span>{formatSize(drive.free_size)} free</span>
                <span>{formatSize(drive.total_size)} total</span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
