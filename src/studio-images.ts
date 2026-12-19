import type { ImageMetadata } from 'astro';

export type StudioSide = 'front' | 'back' | 'left' | 'right';

export const STUDIO_SIDES: readonly { key: StudioSide; label: string }[] = [
  { key: 'front', label: 'Depan' },
  { key: 'back', label: 'Belakang' },
  { key: 'left', label: 'Samping Kiri' },
  { key: 'right', label: 'Samping Kanan' },
];

const assets = import.meta.glob<ImageMetadata>('../Mockup Studio/**/*.png', { eager: true, import: 'default' });

const slugToFolder: Record<string, string> = {
  regular: 'kaos/regular-fit',
  boxy: 'kaos/boxy',
  oversize: 'kaos/oversize',
  raglan: 'kaos/raglan',
  longsleeve: 'kaos/longsleeve',
  polo: 'polo/polo-shirt',
  formal: 'kemeja/formal',
  kasual: 'kemeja/kasual',
  pdh: 'pdh-workshirt/pdh',
  workshirt: 'pdh-workshirt/workshirt',
  parka: 'jaket/parka',
  coach: 'jaket/coach',
  work: 'jaket/work-jacket',
  varsity: 'jaket/varsity',
  bomber: 'jaket/bomber',
  harrington: 'jaket/harrington',
  drill: 'jaket/drill-jacket',
  hoodie: 'jaket/hoodie-jacket',
  jersey: 'jersey/jersey',
  rompi: 'rompi/rompi-custom',
};

export function studioSideImages(slug: string): Record<StudioSide, ImageMetadata> {
  const folder = slugToFolder[slug];
  if (!folder) throw new Error(`Folder Mockup Studio tidak ditemukan untuk slug: ${slug}`);
  const pick = (side: StudioSide) => {
    const img = assets[`../Mockup Studio/${folder}/${side}.png`];
    if (!img) throw new Error(`File Mockup Studio hilang: ${folder}/${side}.png`);
    return img;
  };
  return {
    front: pick('front'),
    back: pick('back'),
    left: pick('left'),
    right: pick('right'),
  };
}
