import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    role: z.string(),
    period: z.string(),
    status: z.string(),
    order: z.number(),
    figure: z
      .enum(['approval', 'rules', 'search', 'warehouse', 'harness', 'brain', 'automation'])
      .optional(),
    stack: z.array(z.string()),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
  }),
});

const site = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/site' }),
  schema: z.object({
    name: z.string(),
    fullName: z.string(),
    role: z.string(),
    description: z.string(),
    email: z.string(),
    phone: z.string(),
    links: z.object({
      github: z.string(),
      linkedin: z.string(),
      website: z.string(),
      resumePdf: z.string(),
      source: z.string(),
    }),
    nav: z.array(z.object({ label: z.string(), href: z.string() })),
    parts: z.array(z.object({ sku: z.string(), name: z.string(), pop: z.number() })),
    commitShare: z.array(
      z.object({ month: z.string(), at: z.number(), share: z.number(), label: z.string() }),
    ),
    skills: z.array(z.object({ area: z.string(), items: z.string() })),
    experience: z.array(
      z.object({
        company: z.string(),
        role: z.string(),
        period: z.string(),
        location: z.string(),
        about: z.string(),
        points: z.array(z.string()),
      }),
    ),
    education: z.array(
      z.object({
        school: z.string(),
        degree: z.string(),
        period: z.string(),
        notes: z.string(),
      }),
    ),
    timeline: z.array(
      z.object({ year: z.string(), entries: z.array(z.tuple([z.string(), z.string()])) }),
    ),
    contributions: z.array(
      z.object({
        project: z.string(),
        repo: z.string(),
        about: z.string(),
        pulls: z.array(z.tuple([z.number(), z.string()])),
      }),
    ),
  }),
});

export const collections = { projects, writing, site };
