/** SVG drawing of a Block Definition Diagram, shared by the canvas and "Export SVG". */
import type { PointerEvent as ReactPointerEvent } from 'react';
import { UML_THEME } from '../editor/UmlShapes';
import type { Point } from '../types/graph';
import {
  blockLayout,
  COMPARTMENT_TITLE_HEIGHT,
  HEADER_HEIGHT,
  LINE_HEIGHT,
  PADDING_X,
  pointAlong,
  relationPaths,
  STEREOTYPES,
  type RelationPath,
} from './geometry';
import type { BddBlock, BddDocument, BddRelation, BddSelection } from './model';

const HEADER_FILL = '#f1f5f9';

type PointerHandler = (event: ReactPointerEvent, id: string) => void;

export interface BddDiagramProps {
  doc: BddDocument;
  selection?: BddSelection | null;
  /** The first block picked while drawing a relation. */
  pendingSource?: string | null;
  onBlockPointerDown?: PointerHandler;
  onRelationPointerDown?: PointerHandler;
}

export function BddDiagram({
  doc,
  selection,
  pendingSource,
  onBlockPointerDown,
  onRelationPointerDown,
}: BddDiagramProps) {
  const paths = relationPaths(doc);
  return (
    <g fontFamily={UML_THEME.font} fill={UML_THEME.ink}>
      {doc.relations.map((relation) => {
        const path = paths.get(relation.id);
        if (!path) return null;
        return (
          <RelationShape
            key={relation.id}
            relation={relation}
            path={path}
            selected={selection?.type === 'relation' && selection.id === relation.id}
            onPointerDown={onRelationPointerDown}
          />
        );
      })}
      {doc.blocks.map((block) => (
        <BlockShape
          key={block.id}
          block={block}
          selected={selection?.type === 'block' && selection.id === block.id}
          pending={pendingSource === block.id}
          onPointerDown={onBlockPointerDown}
        />
      ))}
    </g>
  );
}

function BlockShape({
  block,
  selected,
  pending,
  onPointerDown,
}: {
  block: BddBlock;
  selected: boolean;
  pending: boolean;
  onPointerDown?: PointerHandler;
}) {
  const { width, height, compartments } = blockLayout(block);
  const className = ['bdd-block', selected && 'selected', pending && 'pending'].filter(Boolean).join(' ');
  return (
    <g
      className={className}
      data-block={block.id}
      transform={`translate(${block.x} ${block.y})`}
      onPointerDown={onPointerDown && ((event) => onPointerDown(event, block.id))}
    >
      <rect width={width} height={height} rx={3} fill={UML_THEME.surface} />
      <rect width={width} height={HEADER_HEIGHT} rx={3} fill={HEADER_FILL} />
      <text x={width / 2} y={16} textAnchor="middle" fontSize={11}>
        {STEREOTYPES[block.kind]}
      </text>
      <text x={width / 2} y={32} textAnchor="middle" fontSize={13} fontWeight={700}>
        {block.name}
      </text>
      {compartments.map((compartment) => (
        <g key={compartment.title} data-compartment={compartment.title}>
          <line x1={0} x2={width} y1={compartment.y} y2={compartment.y} stroke={UML_THEME.line} />
          <text
            x={width / 2}
            y={compartment.y + 12}
            textAnchor="middle"
            fontSize={10}
            fontStyle="italic"
            fill={UML_THEME.separator}
          >
            {compartment.title}
          </text>
          {compartment.lines.map((line, index) => (
            <text
              key={index}
              x={PADDING_X}
              y={compartment.y + COMPARTMENT_TITLE_HEIGHT + index * LINE_HEIGHT + 12}
              fontSize={12}
            >
              {line}
            </text>
          ))}
        </g>
      ))}
      <rect
        className="bdd-outline"
        width={width}
        height={height}
        rx={3}
        fill="none"
        stroke={UML_THEME.line}
        strokeWidth={1.3}
      />
    </g>
  );
}

/** The mark at one end of a relation: the tip touches the block, the rest points back along the line. */
function EndMark({ shape, filled, tip, from }: { shape: 'diamond' | 'triangle' | 'arrow'; filled?: boolean; tip: Point; from: Point }) {
  const at = (distance: number, side = 0) => {
    const point = pointAlong(tip, from, distance, side);
    return `${point.x},${point.y}`;
  };
  const points = {
    diamond: [at(0), at(9, 6), at(18), at(9, -6)],
    triangle: [at(0), at(15, 9), at(15, -9)],
    arrow: [at(11, 6), at(0), at(11, -6)],
  }[shape].join(' ');
  const stroke = { className: 'bdd-end', points, stroke: UML_THEME.line, strokeWidth: 1.3 };
  return shape === 'arrow' ? (
    <polyline {...stroke} data-end={shape} fill="none" />
  ) : (
    <polygon
      {...stroke}
      data-end={filled ? `filled-${shape}` : `hollow-${shape}`}
      fill={filled ? UML_THEME.line : UML_THEME.surface}
    />
  );
}

function Caption({ at, text }: { at: Point; text: string }) {
  if (!text) return null;
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="middle"
      fontSize={12}
      stroke={UML_THEME.surface}
      strokeWidth={4}
      paintOrder="stroke"
    >
      {text}
    </text>
  );
}

function RelationShape({
  relation,
  path,
  selected,
  onPointerDown,
}: {
  relation: BddRelation;
  path: RelationPath;
  selected: boolean;
  onPointerDown?: PointerHandler;
}) {
  const { points, labelAt } = path;
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const [start, second] = points;
  const end = points[points.length - 1];
  const beforeEnd = points[points.length - 2];
  return (
    <g
      className={selected ? 'bdd-relation selected' : 'bdd-relation'}
      data-relation={relation.id}
      data-kind={relation.kind}
      onPointerDown={onPointerDown && ((event) => onPointerDown(event, relation.id))}
    >
      {/* A wide invisible line makes the thin one easy to click. */}
      {onPointerDown && <polyline points={line} fill="none" stroke="transparent" strokeWidth={14} />}
      <polyline
        className="bdd-line"
        points={line}
        fill="none"
        stroke={UML_THEME.line}
        strokeWidth={1.3}
        strokeDasharray={relation.kind === 'dependency' ? '6 4' : undefined}
      />
      {relation.kind === 'composition' && <EndMark shape="diamond" filled tip={start} from={second} />}
      {relation.kind === 'aggregation' && <EndMark shape="diamond" tip={start} from={second} />}
      {relation.kind === 'generalization' && <EndMark shape="triangle" tip={end} from={beforeEnd} />}
      {relation.kind === 'dependency' && <EndMark shape="arrow" tip={end} from={beforeEnd} />}
      <Caption at={{ x: labelAt.x, y: labelAt.y - 10 }} text={relation.label} />
      <Caption at={pointAlong(start, second, 28, 12)} text={relation.sourceMultiplicity} />
      <Caption at={pointAlong(end, beforeEnd, 28, -12)} text={relation.targetMultiplicity} />
    </g>
  );
}
