import { formatInfo } from '../core/formats';
import { replaceExt, uniqueNames } from '../core/zip';
import { store, type Item } from '../state';

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function changeLabel(before: number, after: number): { text: string; cls: string } {
  const pct = Math.round((after / before - 1) * 100);
  if (pct === 0) return { text: '±0%', cls: '' };
  return pct < 0 ? { text: `${pct}%`, cls: 'smaller' } : { text: `+${pct}%`, cls: 'larger' };
}

/** 一覧の並び順で重複しない出力ファイル名を作る */
export function outputNames(items: Item[] = store.items): Map<number, string> {
  const ext = formatInfo(store.settings.format).ext;
  const names = uniqueNames(items.map((i) => replaceExt(i.file.name, ext)));
  return new Map(items.map((item, idx) => [item.id, names[idx]]));
}

interface Handlers {
  onEdit: (item: Item) => void;
}

const STATUS_TEXT: Record<Item['status'], string> = {
  decoding: '読み込み中…',
  waiting: '待機中',
  processing: '変換中…',
  done: '',
  error: 'エラー',
};

export function initFileList(handlers: Handlers) {
  const list = document.getElementById('file-list')!;
  const toolbar = document.getElementById('toolbar')!;
  const summary = document.getElementById('summary')!;
  const progress = document.getElementById('progress')!;
  const progressBar = document.getElementById('progress-bar')!;
  const downloadAll = document.getElementById('download-all') as HTMLButtonElement;
  const cards = new Map<number, HTMLLIElement>();

  function createCard(item: Item): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'card';
    li.innerHTML = `
      <div class="thumb"><img alt="" /></div>
      <div class="info">
        <div class="name"></div>
        <div class="meta before"></div>
        <div class="meta after"></div>
        <div class="message"></div>
      </div>
      <div class="actions">
        <button type="button" class="btn ghost small" data-action="edit">✂ 編集</button>
        <a class="btn primary small" data-action="download">ダウンロード</a>
        <button type="button" class="btn icon" data-action="remove" title="削除" aria-label="削除">×</button>
      </div>`;
    li.querySelector('[data-action="edit"]')!.addEventListener('click', () => handlers.onEdit(item));
    li.querySelector('[data-action="remove"]')!.addEventListener('click', () => store.remove(item.id));
    return li;
  }

  function updateCard(li: HTMLLIElement, item: Item, name: string) {
    const img = li.querySelector('img')!;
    if (item.thumbUrl && img.src !== item.thumbUrl) img.src = item.thumbUrl;
    li.querySelector('.name')!.textContent = item.file.name;
    li.querySelector('.name')!.setAttribute('title', item.file.name);

    const src = item.edit?.canvas ?? item.bitmap;
    const before = li.querySelector('.meta.before')!;
    before.textContent = src
      ? `元: ${item.bitmap!.width}×${item.bitmap!.height}${item.edit ? ` → 編集後 ${src.width}×${src.height}` : ''} ・ ${formatBytes(item.file.size)}`
      : formatBytes(item.file.size);

    const after = li.querySelector<HTMLElement>('.meta.after')!;
    if (item.result) {
      const ch = changeLabel(item.file.size, item.result.blob.size);
      after.innerHTML = '';
      after.append(`→ ${item.result.width}×${item.result.height} ・ ${formatBytes(item.result.blob.size)} `);
      const badge = document.createElement('span');
      badge.className = `change ${ch.cls}`;
      badge.textContent = ch.text;
      after.append(badge);
    } else {
      after.textContent = '';
    }
    after.classList.toggle('stale', item.status !== 'done');

    const msg = li.querySelector<HTMLElement>('.message')!;
    msg.className = 'message';
    if (item.status === 'error') {
      msg.textContent = item.error ?? 'エラー';
      msg.classList.add('error');
    } else if (item.status !== 'done') {
      msg.textContent = STATUS_TEXT[item.status];
      msg.classList.add('busy');
    } else {
      msg.textContent = item.warning ?? '';
      if (item.warning) msg.classList.add('warning');
    }

    li.dataset.status = item.status;
    (li.querySelector('[data-action="edit"]') as HTMLButtonElement).disabled = !item.bitmap;
    li.querySelector('[data-action="edit"]')!.classList.toggle('active', !!item.edit);

    const dl = li.querySelector<HTMLAnchorElement>('[data-action="download"]')!;
    const ready = item.status === 'done' && item.result;
    dl.classList.toggle('disabled', !ready);
    dl.setAttribute('aria-disabled', String(!ready));
    if (ready) {
      dl.href = item.result!.url;
      dl.download = name;
    } else {
      dl.removeAttribute('href');
    }
  }

  function renderSummary() {
    const items = store.items;
    toolbar.hidden = items.length === 0;
    const convertible = items.filter((i) => i.status !== 'error');
    const done = convertible.filter((i) => i.status === 'done' && i.result);
    const errors = items.length - convertible.length;

    const total = convertible.length;
    progress.hidden = total === 0 || done.length === total;
    progressBar.style.width = total ? `${(done.length / total) * 100}%` : '0';

    const before = done.reduce((s, i) => s + i.file.size, 0);
    const after = done.reduce((s, i) => s + i.result!.blob.size, 0);
    const parts = [`${items.length} 枚`];
    if (done.length < total) parts.push(`変換中 ${done.length}/${total}`);
    if (done.length) {
      const ch = changeLabel(before, after);
      parts.push(`${formatBytes(before)} → ${formatBytes(after)}（${ch.text}）`);
    }
    if (errors) parts.push(`エラー ${errors} 件`);
    summary.textContent = parts.join(' ・ ');
    downloadAll.disabled = done.length === 0 || done.length < total;
    downloadAll.textContent = done.length > 1 || total > 1 ? 'すべてダウンロード（ZIP）' : 'ダウンロード';
  }

  function renderAll() {
    const names = outputNames();
    const ids = new Set(store.items.map((i) => i.id));
    for (const [id, li] of cards) {
      if (!ids.has(id)) {
        li.remove();
        cards.delete(id);
      }
    }
    for (const item of store.items) {
      let li = cards.get(item.id);
      if (!li) {
        li = createCard(item);
        cards.set(item.id, li);
        list.append(li);
      }
      updateCard(li, item, names.get(item.id)!);
    }
    renderSummary();
  }

  store.onItems((item) => {
    if (!item) return renderAll();
    const li = cards.get(item.id);
    if (li) updateCard(li, item, outputNames().get(item.id)!);
    renderSummary();
  });

  // 出力形式が変わるとファイル名（拡張子）も変わる
  store.onSettings(renderAll);
  renderAll();
}
