import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BddDiagram } from '../../src/bdd/BddShapes';
import { exportBddSvg } from '../../src/bdd/exportSvg';
import { blockBox, blockLayout, relationPaths } from '../../src/bdd/geometry';
import {
  addBlock,
  addRelation,
  emptyDocument,
  updateBlock,
  updateRelation,
  RELATION_KINDS,
  type BddDocument,
  type RelationKind,
} from '../../src/bdd/model';

function pair(...kinds: RelationKind[]): BddDocument {
  let doc = addBlock(emptyDocument(), 'block', 0, 0).doc;
  doc = addBlock(doc, 'block', 400, 0).doc;
  for (const kind of kinds) doc = addRelation(doc, kind, 'b1', 'b2').doc;
  return doc;
}

const draw = (doc: BddDocument) =>
  renderToStaticMarkup(
    <svg>
      <BddDiagram doc={doc} />
    </svg>,
  );

describe('BDD drawing', () => {
  it('shows the stereotype, the name and only the compartments that have text', () => {
    const doc = updateBlock(pair(), 'b1', { name: 'Car', values: ['mass : kg', ''], operations: ['start()'] });
    const html = draw(doc);
    expect(html).toContain('«block»');
    expect(html).toContain('>Car<');
    expect(html).toContain('mass : kg');
    expect(html).toContain('data-compartment="values"');
    expect(html).toContain('data-compartment="operations"');
    expect(html).not.toContain('data-compartment="parts"');
    expect(blockLayout(doc.blocks[0]).height).toBeGreaterThan(blockLayout(doc.blocks[1]).height);
  });

  it('widens a block to hold a long line, Chinese text included', () => {
    const doc = updateBlock(pair(), 'b1', { values: ['這是一個非常非常非常非常長的屬性名稱 : String'] });
    expect(blockLayout(doc.blocks[0]).width).toBeGreaterThan(blockLayout(doc.blocks[1]).width);
  });

  it.each<[RelationKind, string | null]>([
    ['composition', 'filled-diamond'],
    ['aggregation', 'hollow-diamond'],
    ['association', null],
    ['generalization', 'hollow-triangle'],
    ['dependency', 'arrow'],
  ])('draws %s with its own end mark', (kind, end) => {
    const html = draw(pair(kind));
    if (end) expect(html).toContain(`data-end="${end}"`);
    else expect(html).not.toContain('data-end=');
    expect(html.includes('stroke-dasharray')).toBe(kind === 'dependency');
  });

  it('puts a line between the borders of the two blocks', () => {
    const doc = pair('association');
    const [start, end] = relationPaths(doc).get('r1')!.points;
    const [left, right] = doc.blocks.map(blockBox);
    expect(start.x).toBeCloseTo(left.x + left.width);
    expect(end.x).toBeCloseTo(right.x);
  });

  it('keeps several relations between the same blocks apart', () => {
    const doc = pair(...RELATION_KINDS);
    const labelSpots = [...relationPaths(doc).values()].map((path) => `${path.labelAt.x},${path.labelAt.y}`);
    expect(new Set(labelSpots).size).toBe(RELATION_KINDS.length);
  });

  it('draws a relation from a block to itself as a loop outside it', () => {
    const doc = addRelation(pair(), 'composition', 'b1', 'b1').doc;
    const { points } = relationPaths(doc).get('r1')!;
    const box = blockBox(doc.blocks[0]);
    expect(points.length).toBeGreaterThan(2);
    expect(Math.min(...points.map((point) => point.y))).toBeLessThan(box.y);
    expect(Math.max(...points.map((point) => point.x))).toBeGreaterThan(box.x + box.width);
  });

  it('exports a standalone SVG with names and labels escaped', () => {
    const joined = addRelation(updateBlock(pair(), 'b1', { name: 'A<B> & C' }), 'composition', 'b1', 'b2');
    const svg = exportBddSvg(updateRelation(joined.doc, joined.id, { label: 'wheels', targetMultiplicity: '4' }));
    expect(svg.startsWith('<?xml')).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('A&lt;B&gt; &amp; C');
    expect(svg).toContain('>wheels<');
    expect(svg).toContain('>4<');
    // The editor's invisible click targets stay out of the file.
    expect(svg).not.toContain('stroke="transparent"');
  });
});
