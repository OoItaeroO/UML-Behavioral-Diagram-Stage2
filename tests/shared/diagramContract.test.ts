import { describe, expect, it } from 'vitest';
import { exportDocument, importExternalGraph, loadSavedDocument } from '../../src/model/serialization';
import { detectDiagramKind, DIAGRAM_FORMATS } from '../../src/shared/diagramContract';

describe('Stage 2 shared diagramContract & Smart Open detection', () => {
  it('detects explicit unified format headers for all three diagram types', () => {
    expect(detectDiagramKind({ format: DIAGRAM_FORMATS['state-machine'], nodes: [], edges: [] })).toBe('state-machine');
    expect(detectDiagramKind({ format: DIAGRAM_FORMATS.sequence, lifelines: [], messages: [] })).toBe('sequence');
    expect(detectDiagramKind({ format: DIAGRAM_FORMATS.activity, lanes: [], nodes: [], edges: [] })).toBe('activity');
  });

  it('detects legacy and external State Machine formats (v1.0, v1.1, SMD 0.1.0-draft, external graph)', () => {
    expect(detectDiagramKind({ schemaVersion: '0.1.0-draft', regions: [] })).toBe('state-machine');
    expect(detectDiagramKind({ schemaVersion: '1.1', layoutApplied: true, nodes: [], edges: [], regions: [] })).toBe(
      'state-machine',
    );
    expect(
      detectDiagramKind({
        nodes: [{ id: 's1', label: 'Idle' }],
        edges: [{ source: 's1', target: 's1' }],
      }),
    ).toBe('state-machine');
  });

  it('detects Sequence formats (RawDiagram, LayoutModel, and Pretty Sequence algebra JSON)', () => {
    expect(detectDiagramKind({ diagramId: 'seq1', lifelines: ['A', 'B'], messages: [] })).toBe('sequence');
    expect(
      detectDiagramKind({
        diagramId: 'pretty-wf',
        algebra: 'm1 . m2',
        model: { participants: [{ id: 'A', label: 'A' }], interactions: {} },
      }),
    ).toBe('sequence');
  });

  it('detects Activity formats (Q&T v1/v2, alternative lane/from-to keys, and PrettyAD model)', () => {
    expect(
      detectDiagramKind({
        lanes: [{ id: 'l1', name: 'Customer' }],
        nodes: [{ id: 'n1', lane: 'l1', label: 'Start' }],
        edges: [],
      }),
    ).toBe('activity');
    expect(
      detectDiagramKind({
        nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
        edges: [{ from: 'a', to: 'b' }],
      }),
    ).toBe('activity');
    expect(
      detectDiagramKind({
        nodes: [{ id: 'n1', kind: 'action', label: 'Pay' }],
        edges: [{ source: 'n1', target: 'n1' }],
      }),
    ).toBe('activity');
  });

  it('detects Block Definition Diagram files by their format header', () => {
    expect(detectDiagramKind({ format: DIAGRAM_FORMATS.bdd, version: 1, blocks: [], relations: [] })).toBe('bdd');
  });

  it('returns null for unknown payloads', () => {
    expect(detectDiagramKind(null)).toBeNull();
    expect(detectDiagramKind([])).toBeNull();
    expect(detectDiagramKind({ hello: 'world' })).toBeNull();
  });

  it('preserves Process Algebra interaction & meta.source across State Machine save/load round trips', () => {
    const imported = importExternalGraph({
      nodes: [{ id: 's1', label: 'Wait', interaction: 'i_wait' }],
      edges: [{ id: 'e1', source: 's1', target: 's1', label: 'tick' }],
      meta: { name: 'pa-sm', source: 'i_wait . 0' },
    });
    expect(imported.nodes[0].interaction).toBe('i_wait');
    expect(imported.meta?.source).toBe('i_wait . 0');

    const exportedText = exportDocument(imported);
    const parsedExport = JSON.parse(exportedText) as Record<string, unknown>;
    expect(parsedExport.format).toBe('state-machine-diagram');
    expect(parsedExport.version).toBe(2);
    expect(detectDiagramKind(parsedExport)).toBe('state-machine');

    const reloaded = loadSavedDocument(exportedText);
    expect(reloaded.nodes[0].interaction).toBe('i_wait');
    expect(reloaded.meta?.source).toBe('i_wait . 0');
  });
});
