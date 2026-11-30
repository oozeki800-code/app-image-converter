# app-image-converter

ブラウザだけで動く画像変換アプリです。画像はサーバーに送られず、すべて手元のブラウザ内（Canvas API）で処理されます。

## できること

- **形式変換**: PNG / JPEG / WebP（AVIF はブラウザが対応していれば表示）
- **入力**: PNG / JPEG / WebP / GIF / BMP / AVIF / SVG / **PSD・PSB**
  - PSD は統合画像を読み込みます。Photoshop の「PSD および PSB ファイルの互換性を優先」をオンにして保存したファイルが必要です
  - CMYK / 16bit / 32bit の PSD は RGB 8bit に変換します
- **解像度指定**: 幅×高さ / 幅のみ / 高さのみ / 長辺 / 倍率(%)
  - 縦横比の固定、合わせ方（切り抜いて埋める / 余白を付けて収める / 引き伸ばす）、「元より大きくしない」
- **プリセット**: フルHD、Instagram、X、YouTube サムネ、OGP、アイコン、favicon など
- **画質調整**: JPEG / WebP / AVIF の品質スライダー、変換前後のファイルサイズと削減率を表示
- **一括変換**: 複数枚をドラッグ＆ドロップ / 選択 / `Ctrl+V` 貼り付け → まとめて ZIP でダウンロード
- **トリミング・回転・反転**: 画像ごとに編集（比率固定 1:1, 4:3, 3:2, 16:9, 9:16）
- **メタデータ削除**: GPS などの EXIF 情報は出力に残りません。スマホ写真の向きは自動補正
- 設定はブラウザに保存され、次回も引き継がれます

## 開発

```bash
npm install
npm run dev      # 開発サーバー
npm test         # ユニットテスト（サイズ計算）
npm run build    # dist/ に本番ビルド
npm run preview  # ビルド結果の確認
```

`dist/` は相対パスで出力されるので、GitHub Pages などの静的ホスティングにそのまま置けます。

## 構成

| パス | 役割 |
| --- | --- |
| `src/core/resize.ts` | 出力サイズ・描画位置の計算（純粋関数、テストあり） |
| `src/core/decode.ts` | 画像の読み込み（EXIF の向き補正、SVG、PSD 振り分け） |
| `src/core/psd.ts` | `ag-psd` による PSD 読み込み（必要時のみ動的読み込み） |
| `src/core/convert.ts` | Canvas への描画（段階的縮小）とエンコード |
| `src/core/zip.ts` | ZIP 作成（`fflate`）とファイル名の重複回避 |
| `src/processor.ts` | 読み込み・変換キュー（設定変更時に自動で再変換） |
| `src/ui/` | 設定パネル、ファイル一覧、ドロップゾーン、トリミング画面（`cropperjs`） |
