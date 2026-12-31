import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getSiteData, getSortedWriting } from '../utils/content';

export async function GET(context: APIContext) {
  const site = await getSiteData();
  const posts = await getSortedWriting();

  return rss({
    title: `Writing by ${site.name}`,
    description: site.description,
    site: context.site ?? site.links.website,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.summary,
      link: `/writing/${post.id}/`,
    })),
    customData: `<language>en-us</language>`,
  });
}
