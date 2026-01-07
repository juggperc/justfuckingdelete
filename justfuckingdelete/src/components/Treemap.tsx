import { useRef, useEffect, useState, useCallback } from 'react';
import { FileEntry, TreemapRect } from '../types';
import { calculateTreemap } from '../utils/treemap';
import { getColorForEntry, getColorWithOpacity } from '../utils/colors';
import { formatSize } from '../utils/format';

interface TreemapProps {
  data: FileEntry | null;
  selectedPaths: Set<string>;
  onSelect: (path: string, multi: boolean) => void;
  onContextMenu: (e: React.MouseEvent, path: string) => void;
}

export function Treemap({ data, selectedPaths, onSelect, onContextMenu }: TreemapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [rects, setRects] = useState<TreemapRect[]>([]);
  const [hoveredPath, setHoveredPath] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; entry: FileEntry } | null>(null);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setDimensions({ width, height });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Calculate treemap layout
  useEffect(() => {
    if (!data || dimensions.width === 0 || dimensions.height === 0) {
      setRects([]);
      return;
    }

    const computed = calculateTreemap(data, 0, 0, dimensions.width, dimensions.height, 0, 3);
    setRects(computed);
  }, [data, dimensions]);

  // Render canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.width * dpr;
    canvas.height = dimensions.height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    // Sort rects by depth for proper layering
    const sortedRects = [...rects].sort((a, b) => a.depth - b.depth);

    for (const rect of sortedRects) {
      const isSelected = selectedPaths.has(rect.entry.path);
      const isHovered = hoveredPath === rect.entry.path;
      
      const baseColor = getColorForEntry(rect.entry);
      const opacity = 0.8 - rect.depth * 0.15;
      
      // Fill with base color
      ctx.fillStyle = getColorWithOpacity(baseColor, opacity);
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      
      // Selection/hover overlay - only on the specific item
      if (isSelected) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      } else if (isHovered) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      }
      
      // Border
      ctx.strokeStyle = isSelected 
        ? '#fff' 
        : isHovered 
          ? 'rgba(255,255,255,0.8)' 
          : getColorWithOpacity('#000', 0.4);
      ctx.lineWidth = isSelected ? 3 : isHovered ? 2 : 1;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1);
      
      // Label (only for larger rects)
      if (rect.width > 50 && rect.height > 20) {
        ctx.fillStyle = '#fff';
        ctx.font = '11px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'top';
        
        const maxTextWidth = rect.width - 8;
        let text = rect.entry.name;
        const textWidth = ctx.measureText(text).width;
        
        if (textWidth > maxTextWidth) {
          while (text.length > 3 && ctx.measureText(text + '...').width > maxTextWidth) {
            text = text.slice(0, -1);
          }
          text += '...';
        }
        
        // Text shadow for readability
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 2;
        ctx.fillText(text, rect.x + 4, rect.y + 4);
        ctx.shadowBlur = 0;
        
        // Size label
        if (rect.height > 35) {
          ctx.font = '10px Inter, system-ui, sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillText(formatSize(rect.entry.size), rect.x + 4, rect.y + 18);
        }
      }
    }
  }, [rects, selectedPaths, hoveredPath, dimensions]);

  // Find rect at position - get the DEEPEST (smallest) rect containing the point
  const findRectAtPosition = useCallback((x: number, y: number): TreemapRect | null => {
    let deepest: TreemapRect | null = null;
    let maxDepth = -1;
    
    for (const rect of rects) {
      if (x >= rect.x && x <= rect.x + rect.width && 
          y >= rect.y && y <= rect.y + rect.height) {
        // Find the rect with highest depth (most nested)
        if (rect.depth > maxDepth) {
          maxDepth = rect.depth;
          deepest = rect;
        }
      }
    }
    return deepest;
  }, [rects]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const found = findRectAtPosition(x, y);
    setHoveredPath(found?.entry.path || null);
    
    if (found) {
      setTooltip({ x: e.clientX, y: e.clientY, entry: found.entry });
    } else {
      setTooltip(null);
    }
  }, [findRectAtPosition]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const found = findRectAtPosition(x, y);
    if (found) {
      onSelect(found.entry.path, e.ctrlKey || e.metaKey);
    }
  }, [findRectAtPosition, onSelect]);

  const handleContextMenu = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const found = findRectAtPosition(x, y);
    if (found) {
      onContextMenu(e, found.entry.path);
    }
  }, [findRectAtPosition, onContextMenu]);

  const handleMouseLeave = useCallback(() => {
    setHoveredPath(null);
    setTooltip(null);
  }, []);

  return (
    <div ref={containerRef} className="treemap-container">
      <canvas
        ref={canvasRef}
        style={{ width: dimensions.width, height: dimensions.height }}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onContextMenu={handleContextMenu}
      />
      {tooltip && (
        <div 
          className="treemap-tooltip"
          style={{ 
            left: tooltip.x + 10, 
            top: tooltip.y + 10,
          }}
        >
          <div className="tooltip-name">{tooltip.entry.name}</div>
          <div className="tooltip-size">{formatSize(tooltip.entry.size)}</div>
          <div className="tooltip-path">{tooltip.entry.path}</div>
        </div>
      )}
    </div>
  );
}
