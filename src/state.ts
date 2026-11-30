import type Cropper from 'cropperjs';
import type { OutputFormat } from './core/formats';
import type { ResizeOptions } from './core/resize';

export interface Settings {
  format: OutputFormat;
  quality: number;
  background: string;
  fillBackground: boolean;
  resize: ResizeOptions;
}

export interface EditState {
  /** トリミング・回転・反転を適用した画像（元解像度） */
  canvas: HTMLCanvasElement;
  /** 編集画面を開き直したときに復元するための cropper の状態 */
  data: Cropper.Data;
  aspect: number;
}

export interface Result {
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

export type Status = 'decoding' | 'waiting' | 'processing' | 'done' | 'error';

export interface Item {
  id: number;
  file: File;
  status: Status;
  bitmap?: ImageBitmap;
  thumbUrl?: string;
  warning?: string;
  error?: string;
  edit?: EditState;
  result?: Result;
}

export const DEFAULT_SETTINGS: Settings = {
  format: 'image/webp',
  quality: 85,
  background: '#ffffff',
  fillBackground: false,
  resize: {
    mode: 'none',
    width: 1920,
    height: 1080,
    longEdge: 1920,
    percent: 50,
    keepAspect: true,
    fit: 'cover',
    noUpscale: true,
  },
};

const STORAGE_KEY = 'image-converter:settings';

function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved) return { ...DEFAULT_SETTINGS, ...saved, resize: { ...DEFAULT_SETTINGS.resize, ...saved.resize } };
  } catch {
    /* 壊れた設定は無視 */
  }
  return structuredClone(DEFAULT_SETTINGS);
}

type Listener = () => void;

class Store {
  items: Item[] = [];
  settings: Settings = loadSettings();
  private nextId = 1;
  private itemListeners = new Set<(item: Item | null) => void>();
  private settingsListeners = new Set<Listener>();

  /** item を渡すと 1 件の更新、null は一覧そのものの変更（追加・削除） */
  onItems(fn: (item: Item | null) => void) {
    this.itemListeners.add(fn);
  }
  onSettings(fn: Listener) {
    this.settingsListeners.add(fn);
  }

  add(files: File[]): Item[] {
    const added = files.map((file) => ({ id: this.nextId++, file, status: 'decoding' as Status }));
    this.items.push(...added);
    this.emitItems(null);
    return added;
  }

  remove(id: number) {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;
    release(item);
    this.items = this.items.filter((i) => i.id !== id);
    this.emitItems(null);
  }

  clear() {
    this.items.forEach(release);
    this.items = [];
    this.emitItems(null);
  }

  update(item: Item, patch: Partial<Item>) {
    if (patch.result && item.result && patch.result !== item.result) URL.revokeObjectURL(item.result.url);
    if (patch.thumbUrl && item.thumbUrl && patch.thumbUrl !== item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
    Object.assign(item, patch);
    if (this.items.includes(item)) this.emitItems(item);
  }

  setSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch, resize: { ...this.settings.resize, ...patch.resize } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    this.settingsListeners.forEach((fn) => fn());
  }

  private emitItems(item: Item | null) {
    this.itemListeners.forEach((fn) => fn(item));
  }
}

function release(item: Item) {
  item.bitmap?.close();
  if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
  if (item.result) URL.revokeObjectURL(item.result.url);
}

export const store = new Store();
