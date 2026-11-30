import type { FitMode } from './core/resize';

export interface Preset {
  label: string;
  group: string;
  width: number;
  height: number;
  fit: FitMode;
}

export const PRESETS: Preset[] = [
  { group: '画面', label: '4K 3840×2160', width: 3840, height: 2160, fit: 'cover' },
  { group: '画面', label: 'フルHD 1920×1080', width: 1920, height: 1080, fit: 'cover' },
  { group: '画面', label: 'HD 1280×720', width: 1280, height: 720, fit: 'cover' },
  { group: 'SNS', label: 'Instagram 正方形 1080×1080', width: 1080, height: 1080, fit: 'cover' },
  { group: 'SNS', label: 'Instagram 縦 1080×1350', width: 1080, height: 1350, fit: 'cover' },
  { group: 'SNS', label: 'ストーリーズ 1080×1920', width: 1080, height: 1920, fit: 'cover' },
  { group: 'SNS', label: 'X 投稿 1600×900', width: 1600, height: 900, fit: 'cover' },
  { group: 'SNS', label: 'X ヘッダー 1500×500', width: 1500, height: 500, fit: 'cover' },
  { group: 'SNS', label: 'YouTube サムネ 1280×720', width: 1280, height: 720, fit: 'cover' },
  { group: 'SNS', label: 'OGP画像 1200×630', width: 1200, height: 630, fit: 'cover' },
  { group: 'アイコン', label: 'アイコン 512×512', width: 512, height: 512, fit: 'cover' },
  { group: 'アイコン', label: 'アイコン 256×256', width: 256, height: 256, fit: 'cover' },
  { group: 'アイコン', label: 'アイコン 128×128', width: 128, height: 128, fit: 'cover' },
  { group: 'アイコン', label: 'Apple Touch 180×180', width: 180, height: 180, fit: 'cover' },
  { group: 'アイコン', label: 'favicon 32×32', width: 32, height: 32, fit: 'cover' },
];
