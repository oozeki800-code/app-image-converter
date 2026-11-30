import './style.css';
import { detectEncodableFormats } from './core/formats';
import { makeZip } from './core/zip';
import { ingest, markDirty, refreshThumb } from './processor';
import { store, type Item } from './state';
import { openCropModal } from './ui/cropModal';
import { initDropzone } from './ui/dropzone';
import { initFileList, outputNames } from './ui/fileList';
import { initSettings } from './ui/settings';

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

async function editItem(item: Item) {
  if (!item.bitmap) return;
  try {
    const result = await openCropModal(item);
    if (!result || !store.items.includes(item)) return;
    store.update(item, { edit: result.edit });
    await refreshThumb(item);
    markDirty([item]);
  } catch (e) {
    alert((e as Error).message);
  }
}

async function downloadAll() {
  const done = store.items.filter((i) => i.status === 'done' && i.result);
  if (!done.length) return;
  const names = outputNames();
  if (done.length === 1) return download(done[0].result!.url, names.get(done[0].id)!);

  const button = document.getElementById('download-all') as HTMLButtonElement;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'ZIP を作成中…';
  try {
    const zip = await makeZip(done.map((i) => ({ name: names.get(i.id)!, blob: i.result!.blob })));
    const url = URL.createObjectURL(zip);
    download(url, `converted-${new Date().toISOString().slice(0, 10)}.zip`);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

async function main() {
  // ファイル受付は即座に有効にする（形式判定を待たない）
  initFileList({ onEdit: editItem });
  initDropzone((files) => void ingest(files));
  document.getElementById('download-all')!.addEventListener('click', () => void downloadAll());
  document.getElementById('clear-all')!.addEventListener('click', () => {
    if (store.items.length && confirm('一覧の画像をすべて削除しますか？')) store.clear();
  });

  const formats = await detectEncodableFormats();
  // 数値入力の連打で何度も再変換しないよう少し待つ
  initSettings(formats, () => markDirty(store.items, 350));
  // 判定中に追加された画像は、保存済み形式が非対応だった場合に備えて変換し直す
  markDirty();
}

void main();
