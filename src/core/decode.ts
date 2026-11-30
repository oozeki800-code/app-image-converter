import { decodePsd } from './psd';

export interface Decoded {
  bitmap: ImageBitmap;
  warning?: string;
}

async function isPsd(file: File): Promise<boolean> {
  if (/\.(psd|psb)$/i.test(file.name)) return true;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return String.fromCharCode(...head) === '8BPS';
}

const isHeic = (file: File) => /\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/.test(file.type);
const isSvg = (file: File) => file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);

/** <img> 経由でデコード（SVG や createImageBitmap が失敗する形式用） */
function decodeViaImg(file: File, svg: boolean): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        // サイズ指定のない SVG は naturalWidth が 0 になることがあるので既定サイズで描く
        const w = img.naturalWidth || (svg ? 1024 : 0);
        const h = img.naturalHeight || (svg ? 1024 : 0);
        if (!w || !h) throw new Error('画像サイズを取得できません');
        resolve(await createImageBitmap(img, { resizeWidth: w, resizeHeight: h }));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode failed'));
    };
    img.src = url;
  });
}

export async function decodeImage(file: File): Promise<Decoded> {
  if (await isPsd(file)) return decodePsd(file);

  const svg = isSvg(file);
  try {
    if (svg) return { bitmap: await decodeViaImg(file, true) };
    // imageOrientation: 'from-image' で EXIF の向き情報を反映（スマホ写真が横倒しにならない）
    return { bitmap: await createImageBitmap(file, { imageOrientation: 'from-image' }) };
  } catch {
    try {
      return { bitmap: await decodeViaImg(file, svg) };
    } catch {
      if (isHeic(file)) {
        throw new Error('HEIC/HEIF はこのブラウザでは読み込めません（iPhone の設定 > カメラ > フォーマット で「互換性優先」にすると JPEG で撮影できます）');
      }
      throw new Error('この画像形式は読み込めません');
    }
  }
}
