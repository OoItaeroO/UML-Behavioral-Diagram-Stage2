import type { RelationKind } from '../bdd/model';

export const RELATION_LABELS: Record<RelationKind, string> = {
  composition: '組合 Composition',
  aggregation: '聚合 Aggregation',
  association: '關聯 Association',
  generalization: '繼承 Generalization',
  dependency: '相依 Dependency',
};

/** Which block to click first, and which second, when drawing each relation. */
export const RELATION_STEPS: Record<RelationKind, [string, string]> = {
  composition: ['「整體」區塊', '「部分」區塊'],
  aggregation: ['「整體」區塊', '「部分」區塊'],
  association: ['第一個區塊', '第二個區塊'],
  generalization: ['「子」區塊', '「父」區塊'],
  dependency: ['依賴別人的區塊', '被依賴的區塊'],
};
