import Cropper from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import type { EditState, Item } from '../state';

export interface CropResult {
  /** undefined なら編集を解除 */
  edit: EditState | undefined;
}

const dialog = () => document.getElementById('crop-dialog') as HTMLDialogElement;

/** 元画像（向き補正済み）を cropper に渡すための PNG URL を作る */
async function bitmapUrl(bitmap: ImageBitmap): Promise<string> {
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  c.getContext('2d')!.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('画像の準備に失敗しました');
  return URL.createObjectURL(blob);
}

/** 編集ダイアログを開く。キャンセル時は null */
export async function openCropModal(item: Item): Promise<CropResult | null> {
  const dlg = dialog();
  const img = document.getElementById('crop-image') as HTMLImageElement;
  const sizeLabel = document.getElementById('crop-size')!;
  const aspectBox = document.getElementById('crop-aspect')!;
  const bitmap = item.bitmap!;

  const url = await bitmapUrl(bitmap);
  img.src = url;
  await img.decode();

  let aspect = item.edit?.aspect ?? NaN;
  const markAspect = () =>
    aspectBox.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      const a = Number(b.dataset.aspect);
      b.setAttribute('aria-pressed', String(Number.isNaN(a) ? Number.isNaN(aspect) : Math.abs(a - aspect) < 1e-4));
    });
  markAspect();

  dlg.showModal();

  const cropper = new Cropper(img, {
    viewMode: 1,
    autoCropArea: 1,
    checkOrientation: false,
    checkCrossOrigin: false,
    background: true,
    responsive: true,
    toggleDragModeOnDblclick: false,
    aspectRatio: aspect,
    data: item.edit?.data,
    crop(e) {
      sizeLabel.textContent = `${Math.round(e.detail.width)} × ${Math.round(e.detail.height)} px`;
    },
  });

  /**
   * 90°回転すると縦横が入れ替わるが、cropper はクロップ枠をそのまま残すため画像の一部が切れてしまう。
   * 回転後は画像を枠内に収め直し、クロップ枠も（比率指定があればその比率で）最大にする。
   */
  const refit = () => {
    const box = cropper.getContainerData();
    const im = cropper.getImageData();
    const turned = Math.abs(im.rotate ?? 0) % 180 === 90;
    const iw = turned ? im.naturalHeight : im.naturalWidth;
    const ih = turned ? im.naturalWidth : im.naturalHeight;
    const s = Math.min(box.width / iw, box.height / ih);
    const cw = iw * s;
    const ch = ih * s;
    // viewMode 1 では画像がクロップ枠より小さくなれないので、先に枠を縮めてから画像を収める
    cropper.setCropBoxData({ left: box.width / 2, top: box.height / 2, width: 1, height: 1 });
    cropper.setCanvasData({ left: (box.width - cw) / 2, top: (box.height - ch) / 2, width: cw, height: ch });

    const c = cropper.getCanvasData();
    let w = c.width;
    let h = c.height;
    if (!Number.isNaN(aspect)) {
      if (w / h > aspect) w = h * aspect;
      else h = w / aspect;
    }
    cropper.setCropBoxData({ left: c.left + (c.width - w) / 2, top: c.top + (c.height - h) / 2, width: w, height: h });
  };

  return new Promise((resolve) => {
    const ac = new AbortController();
    const finish = (result: CropResult | null) => {
      ac.abort();
      cropper.destroy();
      URL.revokeObjectURL(url);
      img.removeAttribute('src');
      if (dlg.open) dlg.close();
      resolve(result);
    };

    aspectBox.addEventListener(
      'click',
      (e) => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-aspect]');
        if (!b) return;
        aspect = Number(b.dataset.aspect);
        cropper.setAspectRatio(aspect);
        markAspect();
      },
      { signal: ac.signal },
    );

    dlg.addEventListener(
      'click',
      (e) => {
        const action = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
        const data = cropper.getData();
        switch (action) {
          case 'rotate-left':
            cropper.rotate(-90);
            refit();
            break;
          case 'rotate-right':
            cropper.rotate(90);
            refit();
            break;
          case 'flip-h':
            cropper.scaleX(-(data.scaleX || 1));
            break;
          case 'flip-v':
            cropper.scaleY(-(data.scaleY || 1));
            break;
          case 'reset':
            finish({ edit: undefined });
            break;
          case 'apply': {
            const canvas = cropper.getCroppedCanvas({ imageSmoothingQuality: 'high' });
            if (!canvas || !canvas.width || !canvas.height) return finish(null);
            finish({ edit: { canvas, data: cropper.getData(), aspect } });
            break;
          }
        }
      },
      { signal: ac.signal },
    );

    // キャンセルボタン・Esc キー
    dlg.addEventListener('close', () => finish(null), { signal: ac.signal, once: true });
  });
}
