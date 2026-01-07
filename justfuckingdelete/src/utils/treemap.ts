import { FileEntry, TreemapRect } from '../types';

export function calculateTreemap(
  entry: FileEntry,
  x: number,
  y: number,
  width: number,
  height: number,
  depth: number = 0,
  maxDepth: number = 4
): TreemapRect[] {
  const rects: TreemapRect[] = [];
  
  if (width < 2 || height < 2 || depth > maxDepth) return rects;
  
  rects.push({ x, y, width, height, entry, depth });
  
  if (!entry.is_dir || entry.children.length === 0 || depth >= maxDepth) {
    return rects;
  }

  // Sort children by size descending
  const children = [...entry.children]
    .filter(c => c.size > 0)
    .sort((a, b) => b.size - a.size);
  
  if (children.length === 0) return rects;

  const totalSize = children.reduce((sum, c) => sum + c.size, 0);
  if (totalSize === 0) return rects;

  // Padding for nested rectangles
  const padding = 2;
  const innerX = x + padding;
  const innerY = y + padding;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;

  if (innerWidth < 4 || innerHeight < 4) return rects;

  // Squarified treemap layout
  const childRects = squarify(
    children,
    innerX,
    innerY,
    innerWidth,
    innerHeight,
    totalSize,
    depth + 1,
    maxDepth
  );
  
  rects.push(...childRects);
  return rects;
}

function squarify(
  children: FileEntry[],
  x: number,
  y: number,
  width: number,
  height: number,
  totalSize: number,
  depth: number,
  maxDepth: number
): TreemapRect[] {
  const rects: TreemapRect[] = [];
  
  let currentX = x;
  let currentY = y;
  let remainingWidth = width;
  let remainingHeight = height;
  let remainingSize = totalSize;
  
  let i = 0;
  while (i < children.length && remainingWidth > 0 && remainingHeight > 0) {
    const isHorizontal = remainingWidth > remainingHeight;
    const side = isHorizontal ? remainingHeight : remainingWidth;
    
    // Find optimal row
    const row: FileEntry[] = [];
    let rowSize = 0;
    let worstRatio = Infinity;
    
    for (let j = i; j < children.length; j++) {
      const testRow = [...row, children[j]];
      const testSize = rowSize + children[j].size;
      const ratio = calculateWorstAspectRatio(testRow, testSize, side, remainingSize, isHorizontal ? remainingWidth : remainingHeight);
      
      if (ratio <= worstRatio) {
        row.push(children[j]);
        rowSize = testSize;
        worstRatio = ratio;
      } else {
        break;
      }
    }
    
    if (row.length === 0) break;
    
    // Layout row
    const rowDimension = (rowSize / remainingSize) * (isHorizontal ? remainingWidth : remainingHeight);
    let offset = 0;
    
    for (const child of row) {
      const childRatio = child.size / rowSize;
      const childSize = childRatio * side;
      
      const rect: TreemapRect = isHorizontal
        ? {
            x: currentX,
            y: currentY + offset,
            width: rowDimension,
            height: childSize,
            entry: child,
            depth,
          }
        : {
            x: currentX + offset,
            y: currentY,
            width: childSize,
            height: rowDimension,
            entry: child,
            depth,
          };
      
      if (rect.width > 2 && rect.height > 2) {
        rects.push(rect);
        
        if (child.is_dir && child.children.length > 0 && depth < maxDepth) {
          const childRects = calculateTreemap(
            child,
            rect.x,
            rect.y,
            rect.width,
            rect.height,
            depth,
            maxDepth
          );
          // Skip first rect (it's the parent we just added)
          rects.push(...childRects.slice(1));
        }
      }
      
      offset += childSize;
    }
    
    if (isHorizontal) {
      currentX += rowDimension;
      remainingWidth -= rowDimension;
    } else {
      currentY += rowDimension;
      remainingHeight -= rowDimension;
    }
    
    remainingSize -= rowSize;
    i += row.length;
  }
  
  return rects;
}

function calculateWorstAspectRatio(
  row: FileEntry[],
  rowSize: number,
  side: number,
  totalRemaining: number,
  otherSide: number
): number {
  if (row.length === 0 || rowSize === 0) return Infinity;
  
  const rowLength = (rowSize / totalRemaining) * otherSide;
  if (rowLength === 0) return Infinity;
  
  let worst = 0;
  for (const item of row) {
    const itemSize = (item.size / rowSize) * side;
    const ratio = Math.max(rowLength / itemSize, itemSize / rowLength);
    worst = Math.max(worst, ratio);
  }
  
  return worst;
}
