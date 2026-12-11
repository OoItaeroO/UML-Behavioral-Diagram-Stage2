/** Right-hand panel: the properties of whatever is selected on the BDD canvas. */
import { STEREOTYPES } from '../bdd/geometry';
import {
  BLOCK_KINDS,
  COMPARTMENTS,
  RELATION_KINDS,
  reverseRelation,
  updateBlock,
  updateRelation,
  type BddDocument,
  type BddRelation,
  type BddSelection,
  type Compartment,
} from '../bdd/model';
import { RELATION_LABELS } from './bddOptions';

const COMPARTMENT_EXAMPLES: Record<Compartment, string> = {
  parts: 'engine : Engine [1]',
  values: 'mass : kg',
  operations: 'start()',
  constraints: '{F = m * a}',
};

export interface BddInspectorProps {
  doc: BddDocument;
  selection: BddSelection | null;
  /** `mergeKey` makes consecutive edits of one field a single undo step. */
  onEdit: (next: BddDocument, mergeKey?: string) => void;
  onDelete: (selection: BddSelection) => void;
  onError: (message: string) => void;
}

export function BddInspector({ doc, selection, onEdit, onDelete, onError }: BddInspectorProps) {
  const block = selection?.type === 'block' ? doc.blocks.find((item) => item.id === selection.id) : undefined;
  const relation =
    selection?.type === 'relation' ? doc.relations.find((item) => item.id === selection.id) : undefined;
  const nameOf = (id: string) => doc.blocks.find((item) => item.id === id)?.name || id;

  if (block && selection) {
    return (
      <section className="inspector" aria-label="區塊屬性">
        <h2>區塊屬性</h2>
        <label className="field">
          <span>名稱</span>
          <input
            type="text"
            value={block.name}
            spellCheck={false}
            onChange={(event) =>
              onEdit(updateBlock(doc, block.id, { name: event.target.value }), `${block.id}:name`)
            }
          />
        </label>
        <label className="field">
          <span>類型</span>
          <select
            value={block.kind}
            onChange={(event) => {
              const kind = BLOCK_KINDS.find((item) => item === event.target.value);
              if (kind) onEdit(updateBlock(doc, block.id, { kind }));
            }}
          >
            {BLOCK_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {STEREOTYPES[kind]}
              </option>
            ))}
          </select>
        </label>
        {COMPARTMENTS.map((compartment) => (
          <label className="field" key={compartment}>
            <span>{compartment}（一行一項）</span>
            <textarea
              rows={Math.max(2, block[compartment].length)}
              value={block[compartment].join('\n')}
              placeholder={COMPARTMENT_EXAMPLES[compartment]}
              spellCheck={false}
              onChange={(event) => {
                const lines = event.target.value === '' ? [] : event.target.value.split('\n');
                onEdit(updateBlock(doc, block.id, { [compartment]: lines }), `${block.id}:${compartment}`);
              }}
            />
          </label>
        ))}
        <button type="button" className="danger" onClick={() => onDelete(selection)}>
          刪除區塊
        </button>
      </section>
    );
  }

  if (relation && selection) {
    const change = (patch: Parameters<typeof updateRelation>[2], mergeKey?: string) => {
      try {
        onEdit(updateRelation(doc, relation.id, patch), mergeKey);
      } catch (error) {
        onError(error instanceof Error ? error.message : String(error));
      }
    };
    const textField = (
      field: Exclude<keyof BddRelation, 'id' | 'kind' | 'source' | 'target'>,
      title: string,
      example: string,
    ) => (
      <label className="field">
        <span>{title}</span>
        <input
          type="text"
          value={relation[field]}
          placeholder={example}
          spellCheck={false}
          onChange={(event) => change({ [field]: event.target.value }, `${relation.id}:${field}`)}
        />
      </label>
    );
    return (
      <section className="inspector" aria-label="關係屬性">
        <h2>關係屬性</h2>
        <p className="muted-note">
          {nameOf(relation.source)} → {nameOf(relation.target)}
        </p>
        <label className="field">
          <span>類型</span>
          <select
            value={relation.kind}
            onChange={(event) => {
              const kind = RELATION_KINDS.find((item) => item === event.target.value);
              if (kind) change({ kind });
            }}
          >
            {RELATION_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {RELATION_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
        {textField('label', '名稱／角色', 'wheels')}
        {textField('sourceMultiplicity', `${nameOf(relation.source)} 端的多重性`, '1')}
        {textField('targetMultiplicity', `${nameOf(relation.target)} 端的多重性`, '0..*')}
        <button type="button" onClick={() => onEdit(reverseRelation(doc, relation.id))}>
          反轉方向
        </button>
        <button type="button" className="danger" onClick={() => onDelete(selection)}>
          刪除關係
        </button>
      </section>
    );
  }

  return (
    <section className="inspector" aria-label="操作說明">
      <h2>怎麼畫</h2>
      <ul className="hint-list">
        <li>雙擊空白處，或按「+ Block」再點畫布：新增區塊</li>
        <li>選關係種類、按「+ 關係」，再依序點兩個區塊</li>
        <li>點區塊或連線，就能在這裡改名稱和內容</li>
        <li>拖曳移動，Delete 刪除，Ctrl+Z 復原</li>
      </ul>
    </section>
  );
}
