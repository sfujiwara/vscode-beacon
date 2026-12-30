import * as vscode from 'vscode';
import {
  CHARS_PER_CHUNK,
  CHUNKS,
  clamp,
  computeSlotFrame,
  computeSlotMargin,
  formatRgba,
  parseColor,
  type RgbColor,
} from './color.ts';

interface Config {
  color: string;
  duration: number;
}

const FADE_STEPS = 24;
const DELAY_MS = 150;
const NBSP_CHUNK = '\u00a0'.repeat(CHARS_PER_CHUNK);
const EXCLUDED_SCHEMES = new Set(['output', 'debug', 'git-commit']);

const editorKey = (e: vscode.TextEditor): string =>
  `${e.document.uri.toString()}::${e.viewColumn ?? 'none'}`;

const isTarget = (e?: vscode.TextEditor): e is vscode.TextEditor =>
  !!e && !EXCLUDED_SCHEMES.has(e.document.uri.scheme);

function readConfig(): Config {
  const cfg = vscode.workspace.getConfiguration('beacon');
  return {
    color: cfg.get<string>('color', '#ffd700'),
    duration: clamp(Math.round(cfg.get<number>('duration', 800)), 50, 5000),
  };
}

class BeaconAnimator implements vscode.Disposable {
  private rgb: RgbColor;
  private duration: number;
  private readonly slots = Array.from({ length: CHUNKS }, (_, i) => ({
    margin: computeSlotMargin(i),
    decoration: vscode.window.createTextEditorDecorationType({
      rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
    }),
  }));
  private activeEditor?: vscode.TextEditor;
  private activeSlots = new Set<number>();
  private timer?: ReturnType<typeof setTimeout>;
  private lastStep = -1;

  constructor(config: Config) {
    this.rgb = parseColor(config.color);
    this.duration = config.duration;
  }

  updateConfig(config: Config): void {
    this.rgb = parseColor(config.color);
    this.duration = config.duration;
  }

  scheduleBlink(editor: vscode.TextEditor): void {
    this.stop();
    if (editor.document.isClosed) return;
    this.timer = setTimeout(() => {
      if (!editor.document.isClosed && editor === vscode.window.activeTextEditor) {
        this.blink(editor);
      }
    }, 20);
  }

  blink(editor: vscode.TextEditor): void {
    this.stop();
    if (editor.document.isClosed) return;

    this.activeEditor = editor;
    const pos = editor.selection.active;
    this.renderFrame(editor, pos, 0);
    if (!this.activeEditor) return;

    this.timer = setTimeout(() => {
      const startedAt = Date.now();
      const tick = () => {
        if (!this.activeEditor || this.activeEditor.document.isClosed) return this.stop();
        const progress = (Date.now() - startedAt) / this.duration;
        const step = Math.floor(progress * FADE_STEPS);
        if (progress >= 1 || step >= FADE_STEPS) return this.stop();
        if (step !== this.lastStep) this.renderFrame(this.activeEditor, pos, step);
        this.timer = setTimeout(tick, 16);
      };
      this.timer = setTimeout(tick, 16);
    }, DELAY_MS);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.activeEditor && !this.activeEditor.document.isClosed) {
      for (const i of this.activeSlots) {
        this.activeEditor.setDecorations(this.slots[i].decoration, []);
      }
    }
    this.activeSlots.clear();
    this.activeEditor = undefined;
    this.lastStep = -1;
  }

  dispose(): void {
    this.stop();
    this.slots.forEach(({ decoration }) => decoration.dispose());
  }

  private renderFrame(editor: vscode.TextEditor, pos: vscode.Position, step: number): void {
    if (pos.line >= editor.document.lineCount) return this.stop();
    this.lastStep = step;

    const col = clamp(pos.character, 0, editor.document.lineAt(pos.line).text.length);
    const range = new vscode.Range(pos.line, col, pos.line, col);
    const next = new Set<number>();

    for (const { slot, alpha } of computeSlotFrame(step / FADE_STEPS)) {
      next.add(slot);
      const { margin, decoration } = this.slots[slot];
      editor.setDecorations(decoration, [{
        range,
        renderOptions: {
          before: { contentText: NBSP_CHUNK, backgroundColor: formatRgba(this.rgb, alpha), margin },
        },
      }]);
    }

    for (const prev of this.activeSlots) {
      if (!next.has(prev)) editor.setDecorations(this.slots[prev].decoration, []);
    }
    this.activeSlots = next;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  let enabled = true;
  // Referenced by the `when` clause of the bundled keybinding.
  const syncEnabledContext = () =>
    vscode.commands.executeCommand('setContext', 'beacon.enabled', enabled);
  void syncEnabledContext();
  let windowFocused = vscode.window.state.focused;
  let lastEditorKey = vscode.window.activeTextEditor
    ? editorKey(vscode.window.activeTextEditor)
    : undefined;
  const animator = new BeaconAnimator(readConfig());

  context.subscriptions.push(
    animator,

    vscode.commands.registerCommand('beacon.blink', () => {
      if (vscode.window.activeTextEditor) animator.blink(vscode.window.activeTextEditor);
    }),

    vscode.commands.registerCommand('beacon.toggle', () => {
      enabled = !enabled;
      void syncEnabledContext();
      if (!enabled) animator.stop();
      vscode.window.setStatusBarMessage(`Beacon: ${enabled ? 'Enabled' : 'Disabled'}`, 2000);
    }),

    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('beacon')) animator.updateConfig(readConfig());
    }),

    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (!isTarget(editor)) {
        lastEditorKey = undefined;
        animator.stop();
        return;
      }
      const key = editorKey(editor);
      if (key === lastEditorKey) return;
      lastEditorKey = key;
      if (enabled) animator.scheduleBlink(editor);
    }),

    vscode.window.onDidChangeWindowState((state) => {
      const regained = state.focused && !windowFocused;
      windowFocused = state.focused;
      if (regained && enabled && isTarget(vscode.window.activeTextEditor)) {
        animator.blink(vscode.window.activeTextEditor);
      }
    })
  );
}
