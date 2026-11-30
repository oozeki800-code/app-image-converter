import { formatInfo, type FormatInfo, type OutputFormat } from '../core/formats';
import type { FitMode, ResizeMode } from '../core/resize';
import { PRESETS } from '../presets';
import { store } from '../state';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** 設定パネルを組み立てる。onChange は設定が変わるたびに呼ばれる */
export function initSettings(formats: FormatInfo[], onChange: () => void) {
  const formatBox = $('format');
  const quality = $<HTMLInputElement>('quality');
  const qualityValue = $<HTMLOutputElement>('quality-value');
  const qualityField = $('quality-field');
  const preset = $<HTMLSelectElement>('preset');
  const mode = $<HTMLSelectElement>('resize-mode');
  const width = $<HTMLInputElement>('width');
  const height = $<HTMLInputElement>('height');
  const longEdge = $<HTMLInputElement>('long-edge');
  const percent = $<HTMLInputElement>('percent');
  const keepAspect = $<HTMLInputElement>('keep-aspect');
  const fit = $<HTMLSelectElement>('fit');
  const fitField = $('fit-field');
  const noUpscale = $<HTMLInputElement>('no-upscale');
  const background = $<HTMLInputElement>('background');
  const fillBackground = $<HTMLInputElement>('fill-background');
  const backgroundHint = $('background-hint');

  // 保存されていた形式が使えないブラウザなら WebP → PNG に戻す
  if (!formats.some((f) => f.mime === store.settings.format)) {
    store.setSettings({ format: formats.some((f) => f.mime === 'image/webp') ? 'image/webp' : 'image/png' });
  }

  for (const f of formats) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = f.label;
    b.dataset.value = f.mime;
    b.addEventListener('click', () => change({ format: f.mime as OutputFormat }));
    formatBox.append(b);
  }

  preset.innerHTML = '<option value="">カスタム</option>';
  for (const group of [...new Set(PRESETS.map((p) => p.group))]) {
    const og = document.createElement('optgroup');
    og.label = group;
    PRESETS.forEach((p, i) => {
      if (p.group === group) og.append(new Option(p.label, String(i)));
    });
    preset.append(og);
  }

  const num = (el: HTMLInputElement) => el.valueAsNumber;
  const change = (patch: Parameters<typeof store.setSettings>[0]) => {
    store.setSettings(patch);
    sync();
    onChange();
  };

  quality.addEventListener('input', () => change({ quality: num(quality) }));
  mode.addEventListener('change', () => change({ resize: { ...store.settings.resize, mode: mode.value as ResizeMode } }));
  width.addEventListener('input', () => change({ resize: { ...store.settings.resize, width: num(width) } }));
  height.addEventListener('input', () => change({ resize: { ...store.settings.resize, height: num(height) } }));
  longEdge.addEventListener('input', () => change({ resize: { ...store.settings.resize, longEdge: num(longEdge) } }));
  percent.addEventListener('input', () => change({ resize: { ...store.settings.resize, percent: num(percent) } }));
  keepAspect.addEventListener('change', () => change({ resize: { ...store.settings.resize, keepAspect: keepAspect.checked } }));
  fit.addEventListener('change', () => change({ resize: { ...store.settings.resize, fit: fit.value as FitMode } }));
  noUpscale.addEventListener('change', () => change({ resize: { ...store.settings.resize, noUpscale: noUpscale.checked } }));
  background.addEventListener('input', () => change({ background: background.value }));
  fillBackground.addEventListener('change', () => change({ fillBackground: fillBackground.checked }));
  preset.addEventListener('change', () => {
    const p = PRESETS[Number(preset.value)];
    if (!p) return;
    change({ resize: { ...store.settings.resize, mode: 'exact', width: p.width, height: p.height, keepAspect: false, fit: p.fit } });
  });

  function sync() {
    const s = store.settings;
    const r = s.resize;
    const info = formatInfo(s.format);

    formatBox.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === s.format));
    });

    qualityField.hidden = !info.lossy;
    quality.value = String(s.quality);
    qualityValue.textContent = String(s.quality);

    mode.value = r.mode;
    // 入力中の値は上書きしない（カーソル位置が飛ぶため）
    const setNum = (el: HTMLInputElement, v: number) => {
      if (document.activeElement !== el) el.value = Number.isFinite(v) ? String(v) : '';
    };
    setNum(width, r.width);
    setNum(height, r.height);
    setNum(longEdge, r.longEdge);
    setNum(percent, r.percent);
    keepAspect.checked = r.keepAspect;
    fit.value = r.fit;
    noUpscale.checked = r.noUpscale;

    document.querySelectorAll<HTMLElement>('#settings [data-show]').forEach((el) => {
      el.hidden = !el.dataset.show!.split(' ').includes(r.mode);
    });
    document.querySelectorAll<HTMLElement>('#settings [data-hide]').forEach((el) => {
      el.hidden = el.dataset.hide!.split(' ').includes(r.mode);
    });
    if (r.mode === 'exact') fitField.hidden = r.keepAspect;

    const idx = PRESETS.findIndex(
      (p) => r.mode === 'exact' && !r.keepAspect && p.width === r.width && p.height === r.height && p.fit === r.fit,
    );
    preset.value = idx >= 0 ? String(idx) : '';

    background.value = s.background;
    fillBackground.checked = !info.alpha || s.fillBackground;
    fillBackground.disabled = !info.alpha;
    backgroundHint.textContent = !info.alpha
      ? `${info.label} は透過に対応していないため、透過部分はこの色になります。`
      : s.fillBackground
        ? '透過部分と余白をこの色で塗りつぶします。'
        : '透過はそのまま保持されます（余白も透明）。';
  }

  sync();
}
