import { convert, type Source } from './core/convert';
import { decodeImage } from './core/decode';
import { computeLayout } from './core/resize';
import { store, type Item } from './state';

/** 変換し直しが必要な item の id */
const dirty = new Set<number>();
let running = false;
let debounce: number | undefined;

export function sourceOf(item: Item): Source | undefined {
  return item.edit?.canvas ?? item.bitmap;
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

async function makeThumb(src: Source): Promise<string> {
  const max = 240;
  const s = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s));
  c.height = Math.max(1, Math.round(src.height * s));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  return blob ? URL.createObjectURL(blob) : '';
}

/** ファイルを追加して読み込み → 変換まで行う */
export async function ingest(files: File[]) {
  const items = store.add(files);
  for (const item of items) {
    try {
      const { bitmap, warning } = await decodeImage(item.file);
      if (!store.items.includes(item)) {
        bitmap.close();
        continue;
      }
      store.update(item, { bitmap, warning, thumbUrl: await makeThumb(bitmap), status: 'waiting' });
      markDirty([item]);
    } catch (e) {
      store.update(item, { status: 'error', error: (e as Error).message });
    }
  }
}

/** 編集後など、特定の item のサムネイルを作り直す */
export async function refreshThumb(item: Item) {
  const src = sourceOf(item);
  if (src) store.update(item, { thumbUrl: await makeThumb(src) });
}

/** 変換をやり直す。items 省略時は全件。delay ms 待ってから（連続した設定変更をまとめる） */
export function markDirty(items: Item[] = store.items, delay = 0) {
  for (const item of items) {
    if (!item.bitmap) continue;
    dirty.add(item.id);
    if (item.status !== 'processing') store.update(item, { status: 'waiting' });
  }
  clearTimeout(debounce);
  debounce = window.setTimeout(run, delay);
}

async function run() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const item = store.items.find((i) => dirty.has(i.id));
      if (!item) break;
      dirty.delete(item.id);
      const src = sourceOf(item);
      if (!src) continue;

      store.update(item, { status: 'processing', error: undefined });
      const settings = store.settings;
      try {
        const layout = computeLayout(src.width, src.height, settings.resize);
        const blob = await convert(src, layout, settings);
        // 変換中に設定が変わった・削除された場合は結果を捨てる
        if (!store.items.includes(item) || dirty.has(item.id)) continue;
        store.update(item, {
          status: 'done',
          result: { blob, url: URL.createObjectURL(blob), width: layout.outW, height: layout.outH },
        });
      } catch (e) {
        if (store.items.includes(item) && !dirty.has(item.id)) {
          store.update(item, { status: 'error', error: (e as Error).message });
        }
      }
      await nextFrame(); // UI を固めない
    }
  } finally {
    running = false;
  }
}
