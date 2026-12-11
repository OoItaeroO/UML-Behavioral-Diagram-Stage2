/** Sizes of blocks and the lines relations are drawn along. */
import type { Box } from '../editor/geometry';
import { textWidth } from '../editor/umlGeometry';
import type { Point } from '../types/graph';
import { COMPARTMENTS, type BddBlock, type BddDocument, type BlockKind, type Compartment } from './model';

export const HEADER_HEIGHT = 40;
export const LINE_HEIGHT = 16;
export const COMPARTMENT_TITLE_HEIGHT = 16;
export const PADDING_X = 10;
const COMPARTMENT_BOTTOM = 6;
const MIN_WIDTH = 140;
const FAN_SPACING = 44;

export const STEREOTYPES: Record<BlockKind, string> = {
  block: '«block»',
  interfaceBlock: '«interfaceBlock»',
  constraintBlock: '«constraint»',
  valueType: '«valueType»',
};

export interface CompartmentLayout {
  title: Compartment;
  lines: string[];
  /** Top of the compartment, relative to the block. */
  y: number;
}

export interface BlockLayout {
  width: number;
  height: number;
  /** Only the compartments that have something written in them. */
  compartments: CompartmentLayout[];
}

export function blockLayout(block: BddBlock): BlockLayout {
  const compartments: CompartmentLayout[] = [];
  let height = HEADER_HEIGHT;
  let widest = Math.max(textWidth(STEREOTYPES[block.kind], 11), textWidth(block.name, 13));
  for (const title of COMPARTMENTS) {
    const lines = block[title].filter((line) => line.trim() !== '');
    if (lines.length === 0) continue;
    compartments.push({ title, lines, y: height });
    height += COMPARTMENT_TITLE_HEIGHT + lines.length * LINE_HEIGHT + COMPARTMENT_BOTTOM;
    widest = Math.max(widest, ...lines.map((line) => textWidth(line, 12)));
  }
  return { width: Math.ceil(Math.max(MIN_WIDTH, widest + PADDING_X * 2)), height, compartments };
}

export function blockBox(block: BddBlock): Box {
  const { width, height } = blockLayout(block);
  return { x: block.x, y: block.y, width, height };
}

const center = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** Where the line from the middle of `box` towards `toward` crosses its border. */
export function borderPoint(box: Box, toward: Point): Point {
  const from = center(box);
  const dx = toward.x - from.x;
  const dy = toward.y - from.y;
  if (dx === 0 && dy === 0) return from;
  const reach = Math.min(
    dx === 0 ? Infinity : box.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : box.height / 2 / Math.abs(dy),
  );
  return { x: from.x + dx * reach, y: from.y + dy * reach };
}

/** The point `distance` along the way from `from` to `to`, moved `side` pixels off that line. */
export function pointAlong(from: Point, to: Point, distance: number, side = 0): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  return { x: from.x + ux * distance - uy * side, y: from.y + uy * distance + ux * side };
}

export interface RelationPath {
  points: Point[];
  labelAt: Point;
}

/** A loop above the top-right corner, for a block related to itself. */
function selfLoop(box: Box, index: number): RelationPath {
  const reach = 26 + index * 22;
  const right = box.x + box.width;
  const startY = box.y + Math.min(box.height / 2, 20);
  const endX = right - Math.min(box.width / 3, 40);
  return {
    points: [
      { x: right, y: startY },
      { x: right + reach, y: startY },
      { x: right + reach, y: box.y - reach },
      { x: endX, y: box.y - reach },
      { x: endX, y: box.y },
    ],
    labelAt: { x: (right + reach + endX) / 2, y: box.y - reach },
  };
}

/** A straight line per relation; relations joining the same two blocks are bent apart. */
export function relationPaths(doc: BddDocument): Map<string, RelationPath> {
  const boxes = new Map(doc.blocks.map((block) => [block.id, blockBox(block)]));
  const pairs = new Map<string, BddDocument['relations']>();
  for (const relation of doc.relations) {
    const key = JSON.stringify([relation.source, relation.target].sort());
    pairs.set(key, [...(pairs.get(key) ?? []), relation]);
  }

  const paths = new Map<string, RelationPath>();
  for (const group of pairs.values()) {
    group.forEach((relation, index) => {
      const from = boxes.get(relation.source);
      const to = boxes.get(relation.target);
      if (!from || !to) return;
      if (relation.source === relation.target) {
        paths.set(relation.id, selfLoop(from, index));
        return;
      }
      // The bend is measured from the same side whichever way the relation points.
      const [first, second] = relation.source < relation.target ? [from, to] : [to, from];
      const a = center(first);
      const b = center(second);
      const offset = (index - (group.length - 1) / 2) * FAN_SPACING;
      const half = Math.hypot(b.x - a.x, b.y - a.y) / 2;
      const middle = pointAlong(a, b, half, offset);
      if (offset === 0) {
        const start = borderPoint(from, center(to));
        const end = borderPoint(to, center(from));
        paths.set(relation.id, {
          points: [start, end],
          labelAt: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
        });
      } else {
        paths.set(relation.id, {
          points: [borderPoint(from, middle), middle, borderPoint(to, middle)],
          labelAt: middle,
        });
      }
    });
  }
  return paths;
}

/** Everything the diagram draws, for fitting the view and sizing the exported image. */
export function bddBoxes(doc: BddDocument): Box[] {
  const boxes = doc.blocks.map(blockBox);
  const paths = relationPaths(doc);
  for (const relation of doc.relations) {
    const path = paths.get(relation.id);
    if (!path) continue;
    for (const point of path.points) boxes.push({ x: point.x - 8, y: point.y - 8, width: 16, height: 16 });
    if (relation.label) {
      const width = textWidth(relation.label, 12);
      boxes.push({ x: path.labelAt.x - width / 2, y: path.labelAt.y - 18, width, height: 20 });
    }
  }
  return boxes;
}
