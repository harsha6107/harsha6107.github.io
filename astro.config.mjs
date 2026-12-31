import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://harsha6107.github.io',
  base: '/',
  output: 'static',
  trailingSlash: 'ignore',
  compressHTML: true,
  redirects: {
    '/projects/agentic-ai-mcp-platform': '/projects/ai-assistant',
    '/projects/industrial-rag-etim-classification': '/projects/document-ai-and-cmu',
    '/writing/cutting-snowflake-cdc-cost-95-percent': '/writing/letting-snowflake-sleep',
    '/projects/catalog-search-26m': '/projects/catalog-search',
    '/writing/part-number-search-at-26m-scale': '/writing/part-number-search',
    '/writing/company-wide-ai-adoption-and-agent-harness': '/projects/company-ai-adoption',
  },
  integrations: [mdx(), sitemap()],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
      wrap: true,
    },
  },
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    build: {
      assetsInlineLimit: 4096,
    },
  },
});
