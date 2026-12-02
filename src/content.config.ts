import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { countrySchema } from './lib/schema';

const countries = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/countries' }),
  schema: countrySchema,
});

export const collections = { countries };
