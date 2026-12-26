import { z } from 'astro/zod';
import { CONTINENT_IDS } from './continents';

const nonEmpty = z.string().trim().min(1);

export const sourceSchema = z.object({
  title: nonEmpty,
  url: z.string().url().regex(/^https?:\/\//, 'http(s) の URL にする'),
});

const KATAKANA = /^[ァ-ヶー・]+$/;

export const countrySchema = z
  .object({
    name: nonEmpty,
    /** 並べ替えに使う読み（カタカナ）。カタカナだけでない国名（日本、タイ王国、南アフリカ共和国など）に書く */
    kana: z.string().regex(KATAKANA, 'kana はカタカナで書く').optional(),
    code: z.string().regex(/^[A-Z]{2}$/, 'ISO 3166-1 alpha-2 の大文字2文字にする'),
    continent: z.enum(CONTINENT_IDS),
    adopted: nonEmpty,
    flag: z.string().regex(/^\/flags\/[a-z]{2}\.svg$/, '/flags/<code>.svg にする'),
    sources: z.array(sourceSchema).min(1, '出典を1件以上書く'),
  })
  .refine((c) => KATAKANA.test(c.name) || c.kana !== undefined, {
    message: 'カタカナだけでない国名には、並べ替えのための kana（カタカナの読み）を書く',
    path: ['kana'],
  });

export type Country = z.infer<typeof countrySchema>;
