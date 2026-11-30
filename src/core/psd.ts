import type { PixelArray } from 'ag-psd';

export class PsdError extends Error {}

export interface PsdResult {
  bitmap: ImageBitmap;
  /** 変換で色味が変わる可能性があるときの注意文 */
  warning?: string;
}

const MAX_PIXELS = 16384 * 16384;

/** 0..1 のリニア値を sRGB の 0..255 に変換（32bit PSD はリニアで保存されている） */
function linearToSrgb8(v: number): number {
  const c = v <= 0 ? 0 : v >= 1 ? 1 : v;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

function to8bit(data: PixelArray): Uint8ClampedArray<ArrayBuffer> {
  if (data instanceof Uint8ClampedArray) return new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data.length);
  if (data instanceof Uint8Array) {
    out.set(data);
  } else if (data instanceof Uint16Array) {
    for (let i = 0; i < data.length; i++) out[i] = data[i] >> 8;
  } else {
    // Float32: RGB はリニア→sRGB、アルファはそのまま
    for (let i = 0; i < data.length; i++) {
      out[i] = (i & 3) === 3 ? Math.round(Math.min(1, Math.max(0, data[i])) * 255) : linearToSrgb8(data[i]);
    }
  }
  return out;
}

export async function decodePsd(file: File): Promise<PsdResult> {
  const { readPsd } = await import('ag-psd'); // PSD が来たときだけ読み込む
  const buffer = await file.arrayBuffer();

  // まずヘッダーだけ読んでサイズ・カラーモードを確認（巨大ファイルで固まらないように）
  let header;
  try {
    header = readPsd(buffer, {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
      skipLinkedFilesData: true,
    });
  } catch (e) {
    throw new PsdError(`PSD を読み込めませんでした: ${(e as Error).message}`);
  }

  if (header.width * header.height > MAX_PIXELS) {
    throw new PsdError(`PSD が大きすぎます（${header.width}×${header.height}px）`);
  }
  if (header.imageResources?.versionInfo?.hasRealMergedData === false) {
    throw new PsdError(
      'この PSD には統合画像がありません。Photoshop で「PSD および PSB ファイルの互換性を優先」をオンにして保存し直してください。',
    );
  }

  const psd = readPsd(buffer, {
    skipLayerImageData: true,
    skipThumbnail: true,
    skipLinkedFilesData: true,
    useImageData: true,
  });
  const pixels = psd.imageData;
  if (!pixels) {
    throw new PsdError('PSD の統合画像を取得できませんでした。「互換性を優先」をオンにして保存し直してください。');
  }

  const imageData = new ImageData(to8bit(pixels.data), pixels.width, pixels.height);
  const bitmap = await createImageBitmap(imageData);

  const notes: string[] = [];
  if (psd.colorMode === 4) notes.push('CMYK を RGB に変換');
  if ((psd.bitsPerChannel ?? 8) > 8) notes.push(`${psd.bitsPerChannel}bit を 8bit に変換`);
  return {
    bitmap,
    warning: notes.length ? `${notes.join('・')}したため、色味が少し変わることがあります` : undefined,
  };
}
