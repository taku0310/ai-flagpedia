/** base（例: /ai-flagpedia/）と path をつなぐ。スラッシュは重ねない。 */
export function joinBase(base: string, path: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  return b + path.replace(/^\/+/, '');
}

/** サイト内のリンクや画像のパスには必ずこれを通す（GitHub Pages の base が付く）。 */
export function withBase(path: string): string {
  return joinBase(import.meta.env.BASE_URL, path);
}
