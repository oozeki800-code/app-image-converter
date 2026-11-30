import { formatInfo, type OutputFormat } from './formats';
import type { Layout } from './resize';

export type Source = ImageBitmap | HTMLCanvasElement;

export interface EncodeOptions {
  format: OutputFormat;
  /** 0–100 */
  quality: number;
  /** 背景色（JPEG の透過部分や「収める」の余白に使う） */
  background: string;
  /** 透過対応形式でも背景色で塗りつぶす */
  fillBackground: boolean;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

/**
 * 元画像の切り出し範囲を (dw, dh) に縮小する。
 * 一気に大きく縮小するとジャギーが出るので、1/2 ずつ段階的に縮める。
 */
function stepDown(src: Source, l: Layout): { img: Source; sx: number; sy: number; sw: number; sh: number } {
  let img: Source = src;
  let { sx, sy, sw, sh } = l;
  while (sw / 2 >= l.dw && sh / 2 >= l.dh) {
    const w = Math.max(1, Math.round(sw / 2));
    const h = Math.max(1, Math.round(sh / 2));
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    img = c;
    sx = 0;
    sy = 0;
    sw = w;
    sh = h;
  }
  return { img, sx, sy, sw, sh };
}

export function render(src: Source, layout: Layout, opts: EncodeOptions): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(layout.outW, layout.outH);
  if (!formatInfo(opts.format).alpha || opts.fillBackground) {
    ctx.fillStyle = opts.background;
    ctx.fillRect(0, 0, layout.outW, layout.outH);
  }
  const s = stepDown(src, layout);
  ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, layout.dx, layout.dy, layout.dw, layout.dh);
  return canvas;
}

export function encode(canvas: HTMLCanvasElement, opts: EncodeOptions): Promise<Blob> {
  const info = formatInfo(opts.format);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('エンコードに失敗しました（画像が大きすぎる可能性があります）'))),
      opts.format,
      info.lossy ? opts.quality / 100 : undefined,
    );
  });
}

/** 描画してエンコード。Canvas で再エンコードするので EXIF・GPS などのメタデータは残らない */
export async function convert(src: Source, layout: Layout, opts: EncodeOptions): Promise<Blob> {
  return encode(render(src, layout, opts), opts);
}
