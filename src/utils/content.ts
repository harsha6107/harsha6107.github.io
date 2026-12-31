import { getCollection, getEntry } from 'astro:content';

export async function getSiteData() {
  const entry = await getEntry('site', 'main');
  if (!entry) {
    throw new Error('Missing src/content/site/main.json');
  }
  return entry.data;
}

export async function getSortedProjects() {
  const all = await getCollection('projects');
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getSortedWriting() {
  const all = await getCollection('writing');
  return all.sort(
    (a, b) =>
      b.data.pubDate.getTime() - a.data.pubDate.getTime() ||
      a.data.title.localeCompare(b.data.title),
  );
}

export const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
