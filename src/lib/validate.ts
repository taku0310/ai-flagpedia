import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import matter from 'gray-matter';
import { countrySchema } from './schema';

export const REQUIRED_HEADINGS = ['経緯', 'デザインの意味', '政治・歴史の背景'] as const;

/** 本文に必須の見出し（`## <名前>`、前後の空白は許す）がそろっているか。欠けた見出しごとに1件のエラー。 */
export function checkBody(body: string): string[] {
  const headings = new Set(
    body
      .split(/\r?\n/)
      .map((line) => /^##(?!#)\s*(.+?)\s*$/.exec(line)?.[1])
      .filter((h): h is string => h !== undefined),
  );
  return REQUIRED_HEADINGS.filter((h) => !headings.has(h)).map((h) => `本文に見出し「## ${h}」がない`);
}

/** 国の Markdown を1つ検査する。問題がなければ []。 */
export function checkCountryFile(filePath: string, publicDir: string): string[] {
  const { data, content } = matter(readFileSync(filePath, 'utf-8'));
  const errors: string[] = [];
  const parsed = countrySchema.safeParse(data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.') || '(frontmatter)'}: ${issue.message}`);
    }
  } else {
    const expected = basename(filePath, '.md');
    if (parsed.data.code.toLowerCase() !== expected) {
      errors.push(`code: ${parsed.data.code} がファイル名 ${expected}.md と合わない`);
    }
    if (!existsSync(join(publicDir, parsed.data.flag))) {
      errors.push(`flag: ${parsed.data.flag} が ${publicDir} にない`);
    }
  }
  errors.push(...checkBody(content));
  return errors.map((e) => `${basename(filePath)}: ${e}`);
}
