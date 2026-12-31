import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import type { APIRoute, GetStaticPaths } from 'astro';
import satori from 'satori';
import sharp from 'sharp';
import { getSiteData, getSortedProjects, getSortedWriting } from '../../utils/content';

const font = (weight: number) =>
  fs.readFileSync(
    path.resolve(
      `./node_modules/@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-${weight}-normal.woff`,
    ),
  );
const regular = font(400);
const bold = font(700);
const picture = await sharp(path.resolve('./src/assets/bearing.png'))
  .resize({ width: 900 })
  .png()
  .toBuffer({ resolveWithObject: true });
const bearing = `data:image/png;base64,${picture.data.toString('base64')}`;

export const getStaticPaths: GetStaticPaths = async () => {
  const site = await getSiteData();
  const projects = await getSortedProjects();
  const posts = await getSortedWriting();
  const byline = `${site.name}, ${site.role}`;

  return [
    {
      params: { slug: 'default' },
      props: { title: 'Search, AI tools and data pipelines for industrial parts', byline },
    },
    ...projects.map((p) => ({
      params: { slug: `projects/${p.id}` },
      props: { title: p.data.title, byline },
    })),
    ...posts.map((p) => ({
      params: { slug: `writing/${p.id}` },
      props: { title: p.data.title, byline },
    })),
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const { title, byline } = props as { title: string; byline: string };
  const width = 760;
  const height = Math.round((width * picture.info.height) / picture.info.width);

  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          width: '1200px',
          height: '630px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          backgroundColor: '#a9c6b6',
          color: '#0d241b',
          fontFamily: 'Atkinson',
        },
        children: [
          {
            type: 'img',
            props: {
              src: bearing,
              width,
              height,
              style: { position: 'absolute', right: '-70px', bottom: '-20px' },
            },
          },
          {
            type: 'div',
            props: {
              style: {
                fontSize: '66px',
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: '-0.025em',
                maxWidth: '900px',
              },
              children: title,
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', fontSize: '28px', maxWidth: '300px', lineHeight: 1.3 },
              children: byline,
            },
          },
        ],
      },
    },
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Atkinson', data: regular, weight: 400, style: 'normal' },
        { name: 'Atkinson', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
