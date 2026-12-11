/**
 * SysML Block Definition Diagram (Groups M&N): the document, the edits the
 * editor makes to it, and its JSON file. Nothing here touches the DOM.
 */
import { DIAGRAM_FORMATS } from '../shared/diagramContract';

export const BLOCK_KINDS = ['block', 'interfaceBlock', 'constraintBlock', 'valueType'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export const RELATION_KINDS = ['composition', 'aggregation', 'association', 'generalization', 'dependency'] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

/** The text compartments of a block, in the order they are drawn. */
export const COMPARTMENTS = ['parts', 'values', 'operations', 'constraints'] as const;
export type Compartment = (typeof COMPARTMENTS)[number];

export interface BddBlock extends Record<Compartment, string[]> {
  id: string;
  kind: BlockKind;
  name: string;
  /** Top-left corner. */
  x: number;
  y: number;
}

export interface BddRelation {
  id: string;
  kind: RelationKind;
  /** The whole (composition, aggregation), the subtype (generalization) or the client (dependency). */
  source: string;
  /** The part, the supertype or the supplier. */
  target: string;
  label: string;
  sourceMultiplicity: string;
  targetMultiplicity: string;
}

export interface BddDocument {
  name: string;
  blocks: BddBlock[];
  relations: BddRelation[];
}

export type BddSelection = { type: 'block'; id: string } | { type: 'relation'; id: string };

const DEFAULT_NAMES: Record<BlockKind, string> = {
  block: 'Block',
  interfaceBlock: 'Interface',
  constraintBlock: 'Constraint',
  valueType: 'ValueType',
};

export const emptyDocument = (name = 'block-diagram'): BddDocument => ({ name, blocks: [], relations: [] });

function firstFree(prefix: string, taken: string[]): string {
  const used = new Set(taken);
  let n = 1;
  while (used.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

/** Add an empty block with its top-left corner at (x, y). */
export function addBlock(doc: BddDocument, kind: BlockKind, x: number, y: number): { doc: BddDocument; id: string } {
  const id = firstFree('b', doc.blocks.map((block) => block.id));
  const name = firstFree(DEFAULT_NAMES[kind], doc.blocks.map((block) => block.name));
  const block: BddBlock = {
    id,
    kind,
    name,
    x: Math.round(x),
    y: Math.round(y),
    parts: [],
    values: [],
    operations: [],
    constraints: [],
  };
  return { doc: { ...doc, blocks: [...doc.blocks, block] }, id };
}

export function updateBlock(doc: BddDocument, id: string, patch: Partial<Omit<BddBlock, 'id'>>): BddDocument {
  return { ...doc, blocks: doc.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)) };
}

/** A block cannot be its own supertype; every other relation may join a block to itself. */
function checkEnds(kind: RelationKind, source: string, target: string): void {
  if (kind === 'generalization' && source === target) {
    throw new Error('區塊不能繼承自己。');
  }
}

export function addRelation(
  doc: BddDocument,
  kind: RelationKind,
  source: string,
  target: string,
): { doc: BddDocument; id: string } {
  const known = new Set(doc.blocks.map((block) => block.id));
  if (!known.has(source) || !known.has(target)) throw new Error('關係的兩端都必須是區塊。');
  checkEnds(kind, source, target);
  const id = firstFree('r', doc.relations.map((relation) => relation.id));
  const relation: BddRelation = {
    id,
    kind,
    source,
    target,
    label: '',
    sourceMultiplicity: '',
    targetMultiplicity: '',
  };
  return { doc: { ...doc, relations: [...doc.relations, relation] }, id };
}

export function updateRelation(
  doc: BddDocument,
  id: string,
  patch: Partial<Pick<BddRelation, 'kind' | 'label' | 'sourceMultiplicity' | 'targetMultiplicity'>>,
): BddDocument {
  return {
    ...doc,
    relations: doc.relations.map((relation) => {
      if (relation.id !== id) return relation;
      const next = { ...relation, ...patch };
      checkEnds(next.kind, next.source, next.target);
      return next;
    }),
  };
}

/** Swap the two ends, each keeping its own multiplicity. */
export function reverseRelation(doc: BddDocument, id: string): BddDocument {
  return {
    ...doc,
    relations: doc.relations.map((relation) =>
      relation.id === id
        ? {
            ...relation,
            source: relation.target,
            target: relation.source,
            sourceMultiplicity: relation.targetMultiplicity,
            targetMultiplicity: relation.sourceMultiplicity,
          }
        : relation,
    ),
  };
}

/** Delete a relation, or a block together with every relation that touches it. */
export function removeElement(doc: BddDocument, selection: BddSelection): BddDocument {
  if (selection.type === 'relation') {
    return { ...doc, relations: doc.relations.filter((relation) => relation.id !== selection.id) };
  }
  return {
    ...doc,
    blocks: doc.blocks.filter((block) => block.id !== selection.id),
    relations: doc.relations.filter(
      (relation) => relation.source !== selection.id && relation.target !== selection.id,
    ),
  };
}

export function serializeBdd(doc: BddDocument, savedAt?: string): string {
  return JSON.stringify(
    { format: DIAGRAM_FORMATS.bdd, version: 1, ...(savedAt ? { savedAt } : {}), ...doc },
    null,
    2,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asText(value: unknown, what: string): string {
  if (value === undefined) return '';
  if (typeof value !== 'string') throw new Error(`${what} 必須是文字。`);
  return value;
}

function asLines(value: unknown, what: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((line) => typeof line === 'string')) {
    throw new Error(`${what} 必須是文字清單。`);
  }
  return value;
}

function asId(value: unknown, what: string, seen: Set<string>): string {
  if (typeof value !== 'string' || value === '') throw new Error(`${what} 缺少 id。`);
  if (seen.has(value)) throw new Error(`${what} 的 id「${value}」重複。`);
  seen.add(value);
  return value;
}

function parseBlock(raw: unknown, index: number, seen: Set<string>): BddBlock {
  const what = `第 ${index + 1} 個區塊`;
  if (!isRecord(raw)) throw new Error(`${what}格式錯誤。`);
  const id = asId(raw.id, what, seen);
  const kind = BLOCK_KINDS.find((item) => item === (raw.kind ?? 'block'));
  if (!kind) throw new Error(`${what}的類型「${String(raw.kind)}」不支援。`);
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) throw new Error(`${what}缺少座標。`);
  return {
    id,
    kind,
    name: asText(raw.name, `${what}的名稱`),
    x: raw.x as number,
    y: raw.y as number,
    parts: asLines(raw.parts, `${what}的 parts`),
    values: asLines(raw.values, `${what}的 values`),
    operations: asLines(raw.operations, `${what}的 operations`),
    constraints: asLines(raw.constraints, `${what}的 constraints`),
  };
}

function parseRelation(raw: unknown, index: number, seen: Set<string>, blocks: Set<string>): BddRelation {
  const what = `第 ${index + 1} 個關係`;
  if (!isRecord(raw)) throw new Error(`${what}格式錯誤。`);
  const id = asId(raw.id, what, seen);
  const kind = RELATION_KINDS.find((item) => item === raw.kind);
  if (!kind) throw new Error(`${what}的類型「${String(raw.kind)}」不支援。`);
  const { source, target } = raw;
  if (typeof source !== 'string' || typeof target !== 'string' || !blocks.has(source) || !blocks.has(target)) {
    throw new Error(`${what}指向不存在的區塊。`);
  }
  checkEnds(kind, source, target);
  return {
    id,
    kind,
    source,
    target,
    label: asText(raw.label, `${what}的名稱`),
    sourceMultiplicity: asText(raw.sourceMultiplicity, `${what}的多重性`),
    targetMultiplicity: asText(raw.targetMultiplicity, `${what}的多重性`),
  };
}

/** Read a file written by `serializeBdd`; anything else is rejected with the reason. */
export function parseBdd(text: string): BddDocument {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('不是合法的 JSON。');
  }
  if (!isRecord(data) || data.format !== DIAGRAM_FORMATS.bdd) throw new Error('這不是區塊定義圖 (BDD) 檔案。');
  if (data.version !== 1) throw new Error(`不支援的 BDD 檔案版本：${String(data.version)}。`);
  if (!Array.isArray(data.blocks) || !Array.isArray(data.relations)) {
    throw new Error('檔案缺少 blocks 或 relations。');
  }
  const blockIds = new Set<string>();
  const blocks = data.blocks.map((raw, index) => parseBlock(raw, index, blockIds));
  const relationIds = new Set<string>();
  const relations = data.relations.map((raw, index) => parseRelation(raw, index, relationIds, blockIds));
  return { name: asText(data.name, '名稱') || 'block-diagram', blocks, relations };
}
