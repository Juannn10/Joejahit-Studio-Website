import type { ImageMetadata } from 'astro';

const assets = import.meta.glob<ImageMetadata>('../Mockup Tampilan/**/*.png', { eager: true, import: 'default' });

const models: Record<string, string> = {
  regular: 'Kaos/Reguler Fit/Regular Fit.png',
  boxy: 'Kaos/Boxy/Boxy.png',
  oversize: 'Kaos/Oversize/Oversize.png',
  raglan: 'Kaos/Raglan/Raglan.png',
  longsleeve: 'Kaos/Longsleeve/Longsleeve.png',
  polo: 'Polo/Polo.png',
  formal: 'Kemeja/Formal/Formal.png',
  kasual: 'Kemeja/Kasual/Kasual.png',
  pdh: 'PDH & Workshirt/PDH/mockup_pdh_hanger_transparent.png',
  workshirt: 'PDH & Workshirt/Workshirt/Dark Gray JOEJAHIT Workshirt Mockup.png',
  parka: 'Jaket/Parka/Parka.png',
  coach: 'Jaket/Coach/Coach.png',
  work: 'Jaket/WorkJacket/WorkJacket.png',
  varsity: 'Jaket/Varsity/Varsity.png',
  bomber: 'Jaket/Bomber/Bomber.png',
  harrington: 'Jaket/mockup_harrington_hanger_transparent.png',
  drill: 'Jaket/Drill/Drill.png',
  hoodie: 'Jaket/Hoodie/Hoodie.png',
  jersey: 'Jersey/Jersey.png',
  rompi: 'Rompi/Rompi.png',
};

const cover: Record<string, string> = { kaos: 'boxy', polo: 'polo', kemeja: 'formal', pdh: 'pdh', jaket: 'harrington', jersey: 'jersey', rompi: 'rompi' };
const image = (path?: string): ImageMetadata | undefined => path ? assets[`../Mockup Tampilan/${path}`] : undefined;

export const modelImage = (slug: string) => image(models[slug]);
export const categoryImage = (id: string) => modelImage(cover[id]);

export function cardImage(image: ImageMetadata) {
  const maxW = Math.min(600, image.width);
  const midW = Math.min(360, image.width);
  const widths = midW < maxW ? [midW, maxW] : [maxW];
  return { width: maxW, widths, sizes: '(max-width: 640px) 80vw, 300px', quality: 95, format: 'webp' as const };
}
