/** "Export SVG": the diagram as a standalone file, drawn by the canvas's own component. */
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NOT_XML } from '../editor/exportSvg';
import { UML_THEME } from '../editor/UmlShapes';
import { BddDiagram } from './BddShapes';
import { bddBoxes } from './geometry';
import type { BddDocument } from './model';

const PADDING = 24;
const TITLE = 'SysML Block Definition Diagram';

export function exportBddSvg(doc: BddDocument): string {
  const drawn = bddBoxes(doc);
  const boxes = drawn.length ? drawn : [{ x: 0, y: 0, width: 0, height: 0 }];
  const left = Math.floor(Math.min(...boxes.map((box) => box.x)));
  const top = Math.floor(Math.min(...boxes.map((box) => box.y)));
  const right = Math.ceil(Math.max(...boxes.map((box) => box.x + box.width)));
  const bottom = Math.ceil(Math.max(...boxes.map((box) => box.y + box.height)));
  const page = {
    x: left - PADDING,
    y: top - PADDING,
    width: right - left + PADDING * 2,
    height: bottom - top + PADDING * 2,
  };
  const markup = renderToStaticMarkup(
    h(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: `${page.x} ${page.y} ${page.width} ${page.height}`,
        width: page.width,
        height: page.height,
        role: 'img',
        'aria-label': TITLE,
      },
      h('title', null, TITLE),
      h('rect', { ...page, fill: UML_THEME.surface }),
      h(BddDiagram, { doc }),
    ),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${markup.replace(NOT_XML, '')}\n`;
}
