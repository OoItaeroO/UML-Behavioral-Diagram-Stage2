/** Block Definition Diagram workspace (Groups M&N): a blank canvas to draw a SysML BDD by hand. */
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BddDiagram } from '../bdd/BddShapes';
import { bddBoxes, blockLayout, STEREOTYPES } from '../bdd/geometry';
import { record, redo, seal, startHistory, undo } from '../bdd/history';
import {
  addBlock,
  addRelation,
  BLOCK_KINDS,
  emptyDocument,
  parseBdd,
  RELATION_KINDS,
  removeElement,
  serializeBdd,
  updateBlock,
  type BddDocument,
  type BddSelection,
  type BlockKind,
  type RelationKind,
} from '../bdd/model';
import { deleteSavedBdd, listSavedBdds, loadSavedBdd, saveBdd, type SavedBddEntry } from '../bdd/storage';
import { sanitizeDiagramName } from '../editor/browserStorage';
import { fitViewport, screenToWorld, zoomAt, type Viewport } from '../editor/geometry';
import type { DiagramWorkspaceHandle } from '../shared/diagramContract';
import { downloadFile } from '../shared/download';
import type { Point } from '../types/graph';
import { BddInspector } from './BddInspector';
import { RELATION_LABELS, RELATION_STEPS } from './bddOptions';
import { FileButton } from './FileButton';
import './bdd.css';

type Mode = 'select' | 'add-block' | 'connect';

// `start` is in client coordinates.
type Drag = { start: Point; view: Viewport; moved: boolean } & (
  | { kind: 'pan' }
  | { kind: 'block'; id: string; origin: Point; mergeKey: string }
);

const DRAG_THRESHOLD = 3;

export interface BddWorkspaceProps {
  isActive?: boolean;
}

export const BddWorkspace = forwardRef<DiagramWorkspaceHandle, BddWorkspaceProps>(
  function BddWorkspace({ isActive = true }, ref) {
    const [history, setHistory] = useState(() => startHistory(emptyDocument()));
    const [selection, setSelection] = useState<BddSelection | null>(null);
    const [mode, setModeState] = useState<Mode>('select');
    const [pendingSource, setPendingSource] = useState<string | null>(null);
    const [blockKind, setBlockKind] = useState<BlockKind>('block');
    const [relationKind, setRelationKind] = useState<RelationKind>('composition');
    const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
    const [status, setStatus] = useState({ text: '空白的區塊定義圖。', isError: false });
    /** The browser-save list; null while the dialog is closed. */
    const [savedList, setSavedList] = useState<SavedBddEntry[] | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const drag = useRef<Drag | null>(null);
    const dragCount = useRef(0);

    const doc = history.present;
    const isEmpty = doc.blocks.length === 0;
    const fileName = sanitizeDiagramName(doc.name.trim() || 'block-diagram');

    const notify = useCallback((text: string) => setStatus({ text, isError: false }), []);
    const fail = useCallback(
      (action: string, error: unknown) =>
        setStatus({ text: `${action}失敗：${error instanceof Error ? error.message : String(error)}`, isError: true }),
      [],
    );

    const edit = useCallback(
      (next: BddDocument, mergeKey?: string) => setHistory((current) => record(current, next, mergeKey ?? null)),
      [],
    );

    const select = useCallback((next: BddSelection | null) => {
      setSelection(next);
      setHistory(seal);
    }, []);

    const setMode = useCallback((next: Mode) => {
      setModeState(next);
      setPendingSource(null);
    }, []);

    const stepBack = useCallback(() => {
      drag.current = null;
      setMode('select');
      setHistory(undo);
    }, [setMode]);

    const stepForward = useCallback(() => {
      drag.current = null;
      setMode('select');
      setHistory(redo);
    }, [setMode]);

    const remove = useCallback(
      (target: BddSelection) => {
        // A drag in progress would put the block back on the next pointer move.
        if (drag.current) return;
        setHistory((current) => record(current, removeElement(current.present, target)));
        setSelection(null);
        setMode('select');
        notify('已刪除（Ctrl+Z 可復原）。');
      },
      [notify, setMode],
    );

    const fit = useCallback((target: BddDocument) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      setViewport(fitViewport(bddBoxes(target), rect.width, rect.height));
    }, []);

    /** Replace the whole diagram. It is an ordinary edit, so Undo brings the old one back. */
    const show = useCallback(
      (next: BddDocument, message: string) => {
        drag.current = null;
        setHistory((current) => record(current, next));
        setSelection(null);
        setMode('select');
        requestAnimationFrame(() => fit(next));
        notify(message);
      },
      [fit, notify, setMode],
    );

    const importJsonText = useCallback(
      (text: string, filename: string) => {
        try {
          show(parseBdd(text), `已開啟「${filename}」。`);
        } catch (error) {
          fail('開啟 BDD 檔案', error);
        }
      },
      [fail, show],
    );

    useImperativeHandle(ref, () => ({ importJsonText, fitToView: () => fit(doc) }), [doc, fit, importJsonText]);

    // Drags are tracked on window so they continue outside the canvas.
    useEffect(() => {
      const move = (event: PointerEvent) => {
        const current = drag.current;
        if (!current) return;
        const dx = event.clientX - current.start.x;
        const dy = event.clientY - current.start.y;
        if (!current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        current.moved = true;
        if (current.kind === 'pan') {
          setViewport({ ...current.view, x: current.view.x + dx, y: current.view.y + dy });
          return;
        }
        const x = Math.round(current.origin.x + dx / current.view.scale);
        const y = Math.round(current.origin.y + dy / current.view.scale);
        setHistory((latest) => record(latest, updateBlock(latest.present, current.id, { x, y }), current.mergeKey));
      };
      const finish = (event: PointerEvent) => {
        move(event);
        drag.current = null;
      };
      const abort = () => {
        drag.current = null;
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', abort);
      return () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', abort);
      };
    }, []);

    useEffect(() => {
      if (!isActive) return;
      const onKeyDown = (event: KeyboardEvent) => {
        // Keys typed into a form belong to the form.
        const target = event.target;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        ) {
          return;
        }
        if (event.ctrlKey || event.metaKey) {
          const key = event.key.toLowerCase();
          if (key !== 'z' && key !== 'y') return;
          event.preventDefault();
          if (key === 'y' || event.shiftKey) stepForward();
          else stepBack();
        } else if (event.key === 'Escape') {
          setMode('select');
          select(null);
        } else if ((event.key === 'Delete' || event.key === 'Backspace') && selection) {
          event.preventDefault();
          remove(selection);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [isActive, remove, select, selection, setMode, stepBack, stepForward]);

    // React registers wheel listeners as passive, which cannot stop page scroll/zoom.
    useEffect(() => {
      const svg = svgRef.current;
      if (!svg) return;
      const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        const rect = svg.getBoundingClientRect();
        const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        setViewport((view) => zoomAt(view, anchor, Math.exp(-event.deltaY * 0.0015)));
      };
      svg.addEventListener('wheel', onWheel, { passive: false });
      return () => svg.removeEventListener('wheel', onWheel);
    }, []);

    const zoomBy = (factor: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      const anchor = rect ? { x: rect.width / 2, y: rect.height / 2 } : { x: 400, y: 300 };
      setViewport((view) => zoomAt(view, anchor, factor));
    };

    const worldPoint = (event: { clientX: number; clientY: number }): Point => {
      const rect = svgRef.current!.getBoundingClientRect();
      return screenToWorld(viewport, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    };

    const dragStart = (event: ReactPointerEvent) => ({
      start: { x: event.clientX, y: event.clientY },
      view: viewport,
      moved: false,
    });

    /** Put a new block with its middle at `at`. */
    const placeBlock = (at: Point) => {
      const created = addBlock(doc, blockKind, 0, 0);
      const { width, height } = blockLayout(created.doc.blocks[created.doc.blocks.length - 1]);
      edit(updateBlock(created.doc, created.id, { x: Math.round(at.x - width / 2), y: Math.round(at.y - height / 2) }));
      select({ type: 'block', id: created.id });
      setMode('select');
      notify('已新增區塊，可在右側改名稱和內容。');
    };

    /** The first pick is the source of a new relation, the second its target. */
    const pickEnd = (id: string) => {
      if (!pendingSource) {
        setPendingSource(id);
        return;
      }
      try {
        const created = addRelation(doc, relationKind, pendingSource, id);
        edit(created.doc);
        select({ type: 'relation', id: created.id });
        setMode('select');
        notify(`已新增「${RELATION_LABELS[relationKind]}」關係。`);
      } catch (error) {
        setPendingSource(null);
        fail('新增關係', error);
      }
    };

    const onCanvasPointerDown = (event: ReactPointerEvent) => {
      if (event.button !== 0) return;
      if (mode === 'add-block') {
        placeBlock(worldPoint(event));
        return;
      }
      select(null);
      drag.current = { kind: 'pan', ...dragStart(event) };
    };

    const onCanvasDoubleClick = (event: ReactMouseEvent) => {
      // Only on empty canvas, not on a block or a line.
      if (mode === 'select' && event.target === event.currentTarget) placeBlock(worldPoint(event));
    };

    const onBlockPointerDown = (event: ReactPointerEvent, id: string) => {
      // When placing a block the click falls through to the canvas.
      if (event.button !== 0 || mode === 'add-block') return;
      event.stopPropagation();
      if (mode === 'connect') {
        pickEnd(id);
        return;
      }
      const block = doc.blocks.find((item) => item.id === id);
      if (!block) return;
      select({ type: 'block', id });
      dragCount.current += 1;
      drag.current = {
        kind: 'block',
        id,
        origin: { x: block.x, y: block.y },
        mergeKey: `drag:${dragCount.current}`,
        ...dragStart(event),
      };
    };

    const onRelationPointerDown = (event: ReactPointerEvent, id: string) => {
      if (event.button !== 0 || mode !== 'select') return;
      event.stopPropagation();
      select({ type: 'relation', id });
    };

    const saveToBrowser = () => {
      try {
        const entry = saveBdd(fileName, doc);
        notify(`已儲存「${entry.name}」至瀏覽器。`);
      } catch (error) {
        fail('瀏覽器儲存', error);
      }
    };

    const openSavedList = () => {
      try {
        setSavedList(listSavedBdds());
      } catch (error) {
        fail('讀取瀏覽器存檔', error);
      }
    };

    const openSaved = (name: string) => {
      setSavedList(null);
      try {
        const loaded = loadSavedBdd(name);
        if (!loaded) throw new Error(`找不到存檔「${name}」`);
        show(loaded, `已開啟瀏覽器存檔「${name}」。`);
      } catch (error) {
        fail('讀取瀏覽器存檔', error);
      }
    };

    const deleteSaved = (name: string) => {
      deleteSavedBdd(name);
      setSavedList(listSavedBdds());
    };

    const saveJson = () => {
      downloadFile(`${fileName}.bdd.json`, serializeBdd(doc), 'application/json');
      notify(`已匯出 ${fileName}.bdd.json。`);
    };

    const openFile = (file: File) => {
      file.text().then(
        (text) => importJsonText(text, file.name),
        (error: unknown) => fail('讀取檔案', error),
      );
    };

    const exportImage = async () => {
      try {
        const { exportBddSvg } = await import('../bdd/exportSvg');
        downloadFile(`${fileName}.svg`, exportBddSvg(doc), 'image/svg+xml;charset=utf-8');
        notify(`已匯出 ${fileName}.svg。`);
      } catch (error) {
        fail('匯出 SVG', error);
      }
    };

    const modeHint =
      mode === 'add-block'
        ? '點畫布放置區塊（Esc 取消）'
        : mode === 'connect'
          ? `${pendingSource ? '再點' : '先點'}${RELATION_STEPS[relationKind][pendingSource ? 1 : 0]}（Esc 取消）`
          : '雙擊空白處新增區塊；拖曳區塊移動、拖曳空白處平移、滾輪縮放';

    return (
      <div className="workspace">
        <nav className="toolbar" aria-label="區塊定義圖工具列">
          <div className="toolbar-group">
            <select
              aria-label="區塊類型"
              value={blockKind}
              onChange={(event) => {
                const kind = BLOCK_KINDS.find((item) => item === event.target.value);
                if (kind) setBlockKind(kind);
              }}
            >
              {BLOCK_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {STEREOTYPES[kind]}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={mode === 'add-block'}
              onClick={() => setMode(mode === 'add-block' ? 'select' : 'add-block')}
            >
              + Block
            </button>
          </div>

          <div className="toolbar-group">
            <select
              aria-label="關係類型"
              value={relationKind}
              onChange={(event) => {
                const kind = RELATION_KINDS.find((item) => item === event.target.value);
                if (kind) setRelationKind(kind);
              }}
            >
              {RELATION_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {RELATION_LABELS[kind]}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={mode === 'connect'}
              disabled={isEmpty}
              onClick={() => setMode(mode === 'connect' ? 'select' : 'connect')}
            >
              + 關係
            </button>
          </div>

          <div className="toolbar-group">
            <button type="button" onClick={stepBack} disabled={history.past.length === 0} title="復原 (Ctrl+Z)">
              Undo
            </button>
            <button type="button" onClick={stepForward} disabled={history.future.length === 0} title="重做 (Ctrl+Y)">
              Redo
            </button>
            <button
              type="button"
              disabled={isEmpty}
              onClick={() => show(emptyDocument(doc.name), '已清空畫布（Ctrl+Z 可復原）。')}
            >
              清空
            </button>
          </div>

          <div className="toolbar-group">
            <button
              type="button"
              className="btn-accent"
              onClick={saveToBrowser}
              disabled={isEmpty}
              title="將目前的圖儲存至瀏覽器 localStorage"
            >
              Save to Browser
            </button>
            <button type="button" onClick={openSavedList}>
              開啟瀏覽器存檔
            </button>
            <button type="button" data-save-json onClick={saveJson} disabled={isEmpty} title="下載 BDD JSON 存檔 (Ctrl+S)">
              Save JSON
            </button>
            <FileButton label="Open JSON" onFile={openFile} title="開啟先前儲存的 BDD JSON 檔案" />
            <button type="button" onClick={exportImage} disabled={isEmpty} title="匯出 SVG 圖片">
              Export SVG
            </button>
          </div>

          <div className="toolbar-group">
            <button type="button" onClick={() => zoomBy(1 / 1.2)} title="縮小">
              −
            </button>
            <span className="zoom-badge" aria-label="縮放比例">
              {Math.round(viewport.scale * 100)}%
            </span>
            <button type="button" onClick={() => zoomBy(1.2)} title="放大">
              +
            </button>
            <button type="button" onClick={() => fit(doc)} disabled={isEmpty}>
              Fit to View
            </button>
          </div>
        </nav>

        <main className="app-main">
          <section className="canvas-area">
            <svg
              ref={svgRef}
              className={`bdd-canvas mode-${mode}`}
              aria-label="區塊定義圖畫布"
              onPointerDown={onCanvasPointerDown}
              onDoubleClick={onCanvasDoubleClick}
            >
              <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
                <BddDiagram
                  doc={doc}
                  selection={selection}
                  pendingSource={pendingSource}
                  onBlockPointerDown={onBlockPointerDown}
                  onRelationPointerDown={onRelationPointerDown}
                />
              </g>
            </svg>
            {isEmpty && <p className="canvas-hint">雙擊任一處，開始畫區塊定義圖</p>}
          </section>
          <div className="side-panel">
            <section className="panel-card">
              <h2>區塊定義圖文件</h2>
              <label className="inline-field">
                <span>名稱</span>
                <input
                  type="text"
                  value={doc.name}
                  spellCheck={false}
                  onChange={(event) => edit({ ...doc, name: event.target.value }, 'document:name')}
                />
              </label>
            </section>
            <BddInspector
              doc={doc}
              selection={selection}
              onEdit={edit}
              onDelete={remove}
              onError={(message) => fail('修改', new Error(message))}
            />
          </div>
        </main>

        <footer className="status-bar">
          <span role="status" className={status.isError ? 'error' : undefined}>
            {status.text}
          </span>
          <span className="mode-hint">{modeHint}</span>
        </footer>

        {savedList && (
          <div className="unified-modal-backdrop" role="dialog" aria-modal="true" aria-label="開啟已儲存的區塊定義圖">
            <div className="unified-modal">
              <div className="unified-modal-head">
                <h3>開啟已儲存的區塊定義圖（瀏覽器）</h3>
                <button type="button" onClick={() => setSavedList(null)}>
                  關閉
                </button>
              </div>
              {savedList.length === 0 ? (
                <p className="muted-note">尚未儲存任何區塊定義圖。請先點擊「Save to Browser」。</p>
              ) : (
                <ul className="saved-items-list">
                  {savedList.map((item) => (
                    <li key={item.name}>
                      <div>
                        <strong>{item.name}</strong>
                        <div className="saved-meta">
                          {item.savedAt ? new Date(item.savedAt).toLocaleString() : ''}
                        </div>
                      </div>
                      <div className="saved-actions">
                        <button type="button" onClick={() => openSaved(item.name)}>
                          開啟
                        </button>
                        <button type="button" onClick={() => deleteSaved(item.name)}>
                          刪除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    );
  },
);
