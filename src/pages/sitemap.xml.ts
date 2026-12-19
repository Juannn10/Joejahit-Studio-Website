import type { APIRoute } from 'astro';
import { products } from '../catalog';

export const prerender = true;

const staticPaths = [
  '/',
  '/katalog/',
  ...products.map(p => `/katalog/${p.id}/`),
  '/studio/',
  '/panduan/',
  '/penawaran/',
];

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() ?? 'https://joejahit.com').replace(/\/$/, '');
  const lastmod = new Date().toISOString().split('T')[0];
  const urls = staticPaths
    .map(path => `  <url><loc>${base}${path}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
