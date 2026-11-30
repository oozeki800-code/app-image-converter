export type OutputFormat = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif';

export interface FormatInfo {
  mime: OutputFormat;
  label: string;
  ext: string;
  /** 品質スライダーが効くか */
  lossy: boolean;
  /** 透過を保持できるか */
  alpha: boolean;
}

export const FORMATS: FormatInfo[] = [
  { mime: 'image/png', label: 'PNG', ext: 'png', lossy: false, alpha: true },
  { mime: 'image/jpeg', label: 'JPEG', ext: 'jpg', lossy: true, alpha: false },
  { mime: 'image/webp', label: 'WebP', ext: 'webp', lossy: true, alpha: true },
  { mime: 'image/avif', label: 'AVIF', ext: 'avif', lossy: true, alpha: true },
];

export function formatInfo(mime: OutputFormat): FormatInfo {
  return FORMATS.find((f) => f.mime === mime)!;
}

/** ブラウザが実際にエンコードできる形式だけを返す（未対応形式は toBlob が PNG にフォールバックする） */
export async function detectEncodableFormats(): Promise<FormatInfo[]> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const results = await Promise.all(
    FORMATS.map(
      (f) =>
        new Promise<boolean>((resolve) => {
          if (f.mime === 'image/png' || f.mime === 'image/jpeg') return resolve(true);
          canvas.toBlob((b) => resolve(!!b && b.type === f.mime), f.mime, 0.5);
        }),
    ),
  );
  return FORMATS.filter((_, i) => results[i]);
}

/** ファイル選択ダイアログで受け付ける拡張子 */
export const ACCEPT = 'image/*,.psd,.psb';
