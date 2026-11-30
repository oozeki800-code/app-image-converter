import { ACCEPT } from '../core/formats';

/** ドラッグ＆ドロップ・クリック選択・クリップボード貼り付けで受け取ったファイルを onFiles に渡す */
export function initDropzone(onFiles: (files: File[]) => void) {
  const zone = document.getElementById('dropzone')!;
  const input = document.getElementById('file-input') as HTMLInputElement;
  input.accept = ACCEPT;

  const take = (list: FileList | File[] | null | undefined) => {
    const files = [...(list ?? [])].filter((f) => f.size > 0);
    if (files.length) onFiles(files);
  };

  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', () => {
    take(input.files);
    input.value = ''; // 同じファイルを再選択できるように
  });

  // ページのどこにドロップしても受け付ける
  let depth = 0;
  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    depth++;
    document.body.classList.add('dragging');
  });
  window.addEventListener('dragleave', () => {
    if (--depth <= 0) {
      depth = 0;
      document.body.classList.remove('dragging');
    }
  });
  window.addEventListener('dragover', (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    document.body.classList.remove('dragging');
    take(e.dataTransfer?.files);
  });

  window.addEventListener('paste', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, [contenteditable]')) return;
    const files = [...(e.clipboardData?.files ?? [])].map((f, i) =>
      // クリップボード画像は名前が "image.png" 固定なので日時を付ける
      f.name === 'image.png' ? new File([f], `pasted-${timestamp()}${i ? `-${i}` : ''}.png`, { type: f.type }) : f,
    );
    take(files);
  });
}

function timestamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
