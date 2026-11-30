/** 出力サイズの決め方 */
export type ResizeMode = 'none' | 'exact' | 'width' | 'height' | 'longEdge' | 'percent';

/** 幅×高さ指定で縦横比を固定しないときの合わせ方 */
export type FitMode = 'stretch' | 'contain' | 'cover';

export interface ResizeOptions {
  mode: ResizeMode;
  width: number;
  height: number;
  longEdge: number;
  percent: number;
  /** exact モードで縦横比を保つ（指定した枠に収まる最大サイズになる） */
  keepAspect: boolean;
  fit: FitMode;
  /** 元画像より大きくしない */
  noUpscale: boolean;
}

/**
 * 描画レイアウト。
 * 元画像の (sx, sy, sw, sh) を、出力キャンバス (outW × outH) の (dx, dy, dw, dh) に描く。
 */
export interface Layout {
  outW: number;
  outH: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

const px = (n: number) => Math.max(1, Math.round(n));
const valid = (n: number) => Number.isFinite(n) && n > 0;

function full(srcW: number, srcH: number, outW: number, outH: number): Layout {
  return { outW, outH, sx: 0, sy: 0, sw: srcW, sh: srcH, dx: 0, dy: 0, dw: outW, dh: outH };
}

/** 縦横比を保って倍率 scale で拡縮 */
function scaled(srcW: number, srcH: number, scale: number, noUpscale: boolean): Layout {
  const s = noUpscale ? Math.min(1, scale) : scale;
  return full(srcW, srcH, px(srcW * s), px(srcH * s));
}

export function computeLayout(srcW: number, srcH: number, o: ResizeOptions): Layout {
  switch (o.mode) {
    case 'none':
      return full(srcW, srcH, srcW, srcH);

    case 'width':
      if (!valid(o.width)) return full(srcW, srcH, srcW, srcH);
      return scaled(srcW, srcH, o.width / srcW, o.noUpscale);

    case 'height':
      if (!valid(o.height)) return full(srcW, srcH, srcW, srcH);
      return scaled(srcW, srcH, o.height / srcH, o.noUpscale);

    case 'longEdge':
      if (!valid(o.longEdge)) return full(srcW, srcH, srcW, srcH);
      return scaled(srcW, srcH, o.longEdge / Math.max(srcW, srcH), o.noUpscale);

    case 'percent':
      if (!valid(o.percent)) return full(srcW, srcH, srcW, srcH);
      return scaled(srcW, srcH, o.percent / 100, o.noUpscale);

    case 'exact': {
      // 片方だけ入力されているときは、その辺に合わせて縦横比維持
      const hasW = valid(o.width);
      const hasH = valid(o.height);
      if (!hasW && !hasH) return full(srcW, srcH, srcW, srcH);
      if (!hasH) return scaled(srcW, srcH, o.width / srcW, o.noUpscale);
      if (!hasW) return scaled(srcW, srcH, o.height / srcH, o.noUpscale);

      const rx = o.width / srcW;
      const ry = o.height / srcH;

      if (o.keepAspect) return scaled(srcW, srcH, Math.min(rx, ry), o.noUpscale);

      // 拡大しない場合は、画像の拡大率が 1 を超えないよう枠ごと縮める（枠の比率は保つ）
      const imageScale = o.fit === 'contain' ? Math.min(rx, ry) : Math.max(rx, ry);
      const k = o.noUpscale && imageScale > 1 ? 1 / imageScale : 1;
      const boxW = o.width * k;
      const boxH = o.height * k;
      const outW = px(boxW);
      const outH = px(boxH);

      if (o.fit === 'stretch') return full(srcW, srcH, outW, outH);

      if (o.fit === 'contain') {
        const s = Math.min(outW / srcW, outH / srcH);
        const dw = px(srcW * s);
        const dh = px(srcH * s);
        return {
          outW, outH,
          sx: 0, sy: 0, sw: srcW, sh: srcH,
          dx: Math.round((outW - dw) / 2), dy: Math.round((outH - dh) / 2), dw, dh,
        };
      }

      // cover: 中央を切り抜いて枠を埋める
      const s = Math.max(outW / srcW, outH / srcH);
      const sw = Math.min(srcW, outW / s);
      const sh = Math.min(srcH, outH / s);
      return {
        outW, outH,
        sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh,
        dx: 0, dy: 0, dw: outW, dh: outH,
      };
    }
  }
}
