import { zip, type Zippable } from 'fflate';

/** 画像は既に圧縮済みなので無圧縮(level 0)で高速に固める */
export async function makeZip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const entries: Zippable = {};
  for (const f of files) {
    entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  }
  return new Promise((resolve, reject) => {
    zip(entries, (err, data) => (err ? reject(err) : resolve(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/zip' }))));
  });
}

/** 出力ファイル名を作る。重複したら「name (2).ext」のように連番を付ける */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n) => {
    let candidate = n;
    const dot = n.lastIndexOf('.');
    const stem = dot > 0 ? n.slice(0, dot) : n;
    const ext = dot > 0 ? n.slice(dot) : '';
    for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${stem} (${i})${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export function replaceExt(name: string, ext: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}.${ext}`;
}
