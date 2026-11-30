import { describe, expect, it } from 'vitest';
import { computeLayout, type ResizeOptions } from '../src/core/resize';

const base: ResizeOptions = {
  mode: 'none', width: 0, height: 0, longEdge: 0, percent: 100,
  keepAspect: true, fit: 'cover', noUpscale: false,
};
const opt = (o: Partial<ResizeOptions>): ResizeOptions => ({ ...base, ...o });
const size = (l: { outW: number; outH: number }) => [l.outW, l.outH];

describe('computeLayout', () => {
  it('none はそのまま', () => {
    expect(size(computeLayout(1920, 1080, opt({})))).toEqual([1920, 1080]);
  });

  it('長辺指定', () => {
    expect(size(computeLayout(1920, 1080, opt({ mode: 'longEdge', longEdge: 800 })))).toEqual([800, 450]);
    expect(size(computeLayout(1080, 1920, opt({ mode: 'longEdge', longEdge: 800 })))).toEqual([450, 800]);
  });

  it('幅のみ・高さのみ', () => {
    expect(size(computeLayout(4000, 3000, opt({ mode: 'width', width: 1000 })))).toEqual([1000, 750]);
    expect(size(computeLayout(4000, 3000, opt({ mode: 'height', height: 300 })))).toEqual([400, 300]);
  });

  it('% 指定', () => {
    expect(size(computeLayout(1000, 500, opt({ mode: 'percent', percent: 25 })))).toEqual([250, 125]);
  });

  it('幅×高さ + 縦横比固定 は枠に収まる最大サイズ', () => {
    expect(size(computeLayout(4000, 3000, opt({ mode: 'exact', width: 1000, height: 1000 })))).toEqual([1000, 750]);
  });

  it('幅×高さ + 引き伸ばし', () => {
    const l = computeLayout(4000, 3000, opt({ mode: 'exact', width: 500, height: 500, keepAspect: false, fit: 'stretch' }));
    expect(l).toMatchObject({ outW: 500, outH: 500, sx: 0, sy: 0, sw: 4000, sh: 3000, dw: 500, dh: 500 });
  });

  it('幅×高さ + 収める(余白)', () => {
    const l = computeLayout(4000, 2000, opt({ mode: 'exact', width: 1000, height: 1000, keepAspect: false, fit: 'contain' }));
    expect(l).toMatchObject({ outW: 1000, outH: 1000, dx: 0, dy: 250, dw: 1000, dh: 500 });
  });

  it('幅×高さ + 切り抜いて埋める', () => {
    const l = computeLayout(4000, 2000, opt({ mode: 'exact', width: 1000, height: 1000, keepAspect: false, fit: 'cover' }));
    expect(l).toMatchObject({ outW: 1000, outH: 1000, sx: 1000, sy: 0, sw: 2000, sh: 2000, dw: 1000, dh: 1000 });
  });

  it('片方だけ入力された exact は縦横比維持', () => {
    expect(size(computeLayout(2000, 1000, opt({ mode: 'exact', width: 500, keepAspect: false })))).toEqual([500, 250]);
  });

  describe('拡大しない', () => {
    it('倍率系は元サイズ止まり', () => {
      expect(size(computeLayout(640, 480, opt({ mode: 'longEdge', longEdge: 1920, noUpscale: true })))).toEqual([640, 480]);
      expect(size(computeLayout(640, 480, opt({ mode: 'percent', percent: 200, noUpscale: true })))).toEqual([640, 480]);
    });

    it('縮小は通常どおり効く', () => {
      expect(size(computeLayout(4000, 3000, opt({ mode: 'width', width: 400, noUpscale: true })))).toEqual([400, 300]);
    });

    it('cover は枠の比率を保ったまま縮む', () => {
      // 1080x1080 cover に 800x600 → 画像倍率 max(1.35, 1.8)=1.8 → 枠を 1/1.8 倍 = 600x600
      const l = computeLayout(800, 600, opt({ mode: 'exact', width: 1080, height: 1080, keepAspect: false, fit: 'cover', noUpscale: true }));
      expect(size(l)).toEqual([600, 600]);
      expect(l.sw).toBeCloseTo(600);
      expect(l.sh).toBeCloseTo(600);
    });
  });

  it('不正値は元サイズにフォールバック', () => {
    expect(size(computeLayout(100, 50, opt({ mode: 'width', width: NaN })))).toEqual([100, 50]);
    expect(size(computeLayout(100, 50, opt({ mode: 'exact' })))).toEqual([100, 50]);
  });

  it('極小でも 1px 以上', () => {
    expect(size(computeLayout(1000, 10, opt({ mode: 'percent', percent: 1 })))).toEqual([10, 1]);
  });
});
