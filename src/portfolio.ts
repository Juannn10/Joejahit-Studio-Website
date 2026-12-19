import type { ImageMetadata } from 'astro';
import kemejaHimpunanImg from '../Portofolio/Kemeja Himpunan/Kemeja Himpunan.jpeg';
import rompiCustom1Img from '../Portofolio/Rompi Custom/Rompi Custom 1.jpeg';
import rompiCustom2Img from '../Portofolio/Rompi Custom/Rompi Custom 2.jpeg';
import jaketReversibleImg from '../Portofolio/Jaket/Jaket Reversiblejpeg.jpeg';
import kaosCustomImg from '../Portofolio/Kaos Custom/Baju Custom.jpeg';
import slayerCustom1Img from '../Portofolio/Slayer Custom 1.jpeg';
import slayerCustom2Img from '../Portofolio/Slayer Custom 2.jpeg';

export interface PortfolioProject {
  id: string;
  name: string;
  detail: string;
  alt: string;
  instagram: string;
  image?: ImageMetadata;
  cropX?: number;
  tag?: string;
}

export interface PortfolioCategory {
  id: string;
  name: string;
  items: PortfolioProject[];
}

export const portfolioCategories: PortfolioCategory[] = [
  {
    id: 'kemeja-himpunan',
    name: 'Kemeja Himpunan',
    items: [
      {
        id: 'kemeja-himpunan-1',
        name: 'Kemeja Himpunan',
        detail: 'Bordir nama di atas saku dada pada kemeja American Drill.',
        alt: 'Kemeja himpunan biru dongker dengan bordir nama di dada',
        image: kemejaHimpunanImg,
        instagram: 'https://www.instagram.com/p/DfgiuppEZFK/',
      },
    ],
  },
  {
    id: 'rompi-custom',
    name: 'Rompi Custom',
    items: [
      {
        id: 'rompi-custom-1',
        name: 'Rompi Custom — American Drill',
        detail: 'Rompi lapangan American Drill kombinasi cokelat tua dan krem dengan bordir nama, emblem, dan saku depan berpenutup.',
        alt: 'Rompi custom cokelat tua dan krem berbahan American Drill dengan bordir nama dan emblem',
        image: rompiCustom1Img,
        instagram: 'https://www.instagram.com/p/DflmR01CJoz/',
      },
      {
        id: 'rompi-custom-2',
        name: 'Rompi Custom — Furing Jaring',
        detail: 'Panel hijau dan krem berbahan American Drill dengan furing jaring dan saku kuning kontras.',
        alt: 'Rompi custom hijau dan krem berbahan American Drill dengan furing jaring dan saku kuning kontras',
        image: rompiCustom2Img,
        instagram: 'https://www.instagram.com/p/DfrJOWGkY_C/',
      },
    ],
  },
  {
    id: 'jaket-reversible',
    name: 'Jaket Reversible',
    items: [
      {
        id: 'jaket-reversible-1',
        name: 'Jaket Reversible',
        detail: 'Perpaduan American Drill dan Taslan Balon pada jaket dua sisi.',
        alt: 'Jaket reversible krem dengan kerah dan panel dada cokelat',
        image: jaketReversibleImg,
        instagram: 'https://www.instagram.com/p/Df8--lQkeKT/',
      },
    ],
  },
  {
    id: 'kaos-custom',
    name: 'Kaos Custom',
    items: [
      {
        id: 'kaos-custom-1',
        name: 'Kaos Custom',
        detail: 'Kaos Cotton Combed 30s putih dengan sablon DTF penuh warna.',
        alt: 'Kaos custom putih berbahan Cotton Combed 30s dengan sablon DTF di dada',
        image: kaosCustomImg,
        instagram: 'https://www.instagram.com/p/Dfv21zhEYwP/',
      },
    ],
  },
  {
    id: 'slayer-custom',
    name: 'Slayer Custom',
    items: [
      {
        id: 'slayer-custom-1',
        name: 'Slayer Custom — Bi Shrinkage Yarn',
        detail: 'Slayer custom berbahan Bi Shrinkage Yarn (varian hitam & putih) dengan sablon logo organisasi.',
        alt: 'Slayer custom hitam dan putih berbahan Bi Shrinkage Yarn dengan logo merah',
        image: slayerCustom1Img,
        instagram: 'https://www.instagram.com/p/DgARRgHEh53/',
      },
      {
        id: 'slayer-custom-2',
        name: 'Slayer Custom 2 Warna — Peles Kahatex',
        detail: 'Slayer custom 2 warna berbahan Peles Kahatex hitam dengan lis pinggir merah marun dan logo putih.',
        alt: 'Slayer custom 2 warna hitam dengan lis merah marun berbahan Peles Kahatex',
        image: slayerCustom2Img,
        instagram: 'https://www.instagram.com/p/DgPSszokSL2/',
      },
    ],
  },
];
