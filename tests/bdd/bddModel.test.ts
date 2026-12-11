import { describe, expect, it } from 'vitest';
import { record, redo, seal, startHistory, undo } from '../../src/bdd/history';
import {
  addBlock,
  addRelation,
  emptyDocument,
  parseBdd,
  removeElement,
  reverseRelation,
  serializeBdd,
  updateBlock,
  updateRelation,
  type BddDocument,
} from '../../src/bdd/model';
import { deleteSavedBdd, listSavedBdds, loadSavedBdd, saveBdd } from '../../src/bdd/storage';
import { detectDiagramKind } from '../../src/shared/diagramContract';

function twoBlocks(): BddDocument {
  const car = addBlock(emptyDocument(), 'block', 0, 0);
  const engine = addBlock(car.doc, 'block', 300, 200);
  return engine.doc;
}

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
  };
}

describe('BDD document edits', () => {
  it('starts blank and gives every new block its own id and name', () => {
    expect(emptyDocument().blocks).toEqual([]);
    const doc = twoBlocks();
    expect(doc.blocks.map((block) => block.id)).toEqual(['b1', 'b2']);
    expect(doc.blocks.map((block) => block.name)).toEqual(['Block1', 'Block2']);
  });

  it('connects blocks, and a block to itself except by generalization', () => {
    const doc = twoBlocks();
    const joined = addRelation(doc, 'composition', 'b1', 'b2');
    expect(joined.doc.relations).toHaveLength(1);
    expect(addRelation(doc, 'composition', 'b1', 'b1').doc.relations).toHaveLength(1);
    expect(() => addRelation(doc, 'generalization', 'b1', 'b1')).toThrow('不能繼承自己');
    expect(() => addRelation(doc, 'association', 'b1', 'missing')).toThrow('兩端');
    const self = addRelation(doc, 'association', 'b1', 'b1');
    expect(() => updateRelation(self.doc, self.id, { kind: 'generalization' })).toThrow('不能繼承自己');
  });

  it('reverses a relation together with its multiplicities', () => {
    const joined = addRelation(twoBlocks(), 'composition', 'b1', 'b2');
    const labelled = updateRelation(joined.doc, joined.id, { sourceMultiplicity: '1', targetMultiplicity: '4' });
    expect(reverseRelation(labelled, joined.id).relations[0]).toMatchObject({
      source: 'b2',
      target: 'b1',
      sourceMultiplicity: '4',
      targetMultiplicity: '1',
    });
  });

  it('deletes a block together with its relations, and a relation on its own', () => {
    const joined = addRelation(twoBlocks(), 'aggregation', 'b1', 'b2');
    const withoutBlock = removeElement(joined.doc, { type: 'block', id: 'b2' });
    expect(withoutBlock.blocks.map((block) => block.id)).toEqual(['b1']);
    expect(withoutBlock.relations).toEqual([]);
    const withoutLine = removeElement(joined.doc, { type: 'relation', id: joined.id });
    expect(withoutLine.blocks).toHaveLength(2);
    expect(withoutLine.relations).toEqual([]);
  });
});

describe('BDD files', () => {
  const full = () => {
    const joined = addRelation(twoBlocks(), 'composition', 'b1', 'b2');
    const named = updateBlock(joined.doc, 'b1', { name: '汽車', values: ['mass : kg'], operations: ['start()'] });
    return updateRelation(named, joined.id, { label: 'engine', targetMultiplicity: '1' });
  };

  it('round-trips through JSON and is recognised by Smart Open', () => {
    const text = serializeBdd(full());
    expect(parseBdd(text)).toEqual(full());
    expect(detectDiagramKind(JSON.parse(text))).toBe('bdd');
  });

  it('rejects other files with a reason', () => {
    const broken = (change: (data: Record<string, any>) => void) => {
      const data = JSON.parse(serializeBdd(full()));
      change(data);
      return () => parseBdd(JSON.stringify(data));
    };
    expect(() => parseBdd('not json')).toThrow('不是合法的 JSON');
    expect(() => parseBdd('{"format":"sequence-diagram"}')).toThrow('不是區塊定義圖');
    expect(broken((data) => (data.version = 2))).toThrow('版本');
    expect(broken((data) => (data.relations[0].target = 'b9'))).toThrow('不存在的區塊');
    expect(broken((data) => (data.blocks[1].id = 'b1'))).toThrow('重複');
    expect(broken((data) => (data.blocks[0].kind = 'actor'))).toThrow('不支援');
    expect(broken((data) => delete data.blocks[0].x)).toThrow('座標');
    expect(broken((data) => (data.blocks[0].values = 'mass'))).toThrow('文字清單');
  });

  it('saves to the browser, lists, reloads and deletes', () => {
    const storage = memoryStorage();
    saveBdd('car', full(), storage);
    expect(listSavedBdds(storage).map((entry) => entry.name)).toEqual(['car']);
    expect(loadSavedBdd('car', storage)).toEqual(full());
    deleteSavedBdd('car', storage);
    expect(listSavedBdds(storage)).toEqual([]);
    expect(loadSavedBdd('car', storage)).toBeNull();
  });
});

describe('BDD undo history', () => {
  it('undoes and redoes edits, merging a run that shares a key', () => {
    const start = startHistory(twoBlocks());
    const typed = ['C', 'Ca', 'Car'].reduce(
      (history, name) => record(history, updateBlock(history.present, 'b1', { name }), 'b1:name'),
      start,
    );
    expect(typed.past).toHaveLength(1);
    expect(undo(typed).present.blocks[0].name).toBe('Block1');
    expect(redo(undo(typed)).present.blocks[0].name).toBe('Car');
  });

  it('gives edits after a seal their own step, and drops redo after a new edit', () => {
    let history = record(startHistory(twoBlocks()), updateBlock(twoBlocks(), 'b1', { name: 'A' }), 'b1:name');
    history = record(seal(history), updateBlock(history.present, 'b1', { name: 'B' }), 'b1:name');
    expect(history.past).toHaveLength(2);
    const back = undo(history);
    expect(back.present.blocks[0].name).toBe('A');
    expect(record(back, emptyDocument()).future).toEqual([]);
  });
});
