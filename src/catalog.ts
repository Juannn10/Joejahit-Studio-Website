export const products = [
  { id: 'kaos', name: 'Kaos', number: '01', use: 'Komunitas / Event', description: 'Potongan kasual untuk kebutuhan tim, komunitas, dan acara.', models: [['regular', 'Regular Fit'], ['boxy', 'Boxy'], ['oversize', 'Oversize'], ['raglan', 'Raglan'], ['longsleeve', 'Longsleeve']], fabrics: ['Cotton Combed 20s', 'Cotton Combed 24s', 'Cotton Combed 30s', 'Cotton Carded', 'CVC'], options: ['Sablon', 'Label custom', 'Modifikasi pola'], size: 'kaos' },
  { id: 'polo', name: 'Polo', number: '02', use: 'Tim / Seragam', description: 'Kaos berkerah untuk tampilan santai yang tetap rapi.', models: [['polo', 'Polo Shirt']], fabrics: ['CVC', 'Lacoste Cotton', 'Lacoste CVC', 'Lacoste PE', 'Pique Cotton', 'Dri-Fit Polo'], options: ['Konsultasi detail kerah dan logo'], size: 'kaos' },
  { id: 'kemeja', name: 'Kemeja', number: '03', use: 'Formal / Kasual', description: 'Pilihan kemeja untuk acara formal dan penggunaan kasual.', models: [['formal', 'Formal'], ['kasual', 'Kasual']], fabrics: ['Formal: konsultasikan bahan dengan tim', 'Kasual: Oxford, Poplin, Toyobo, Linen, Flanel'], options: ['Bordir', 'Kombinasi warna atau bahan', 'Tambah saku'], size: 'kemeja' },
  { id: 'pdh', name: 'PDH & Workshirt', number: '04', use: 'Seragam / Lapangan', description: 'Pilihan kemeja kerja untuk kebutuhan seragam dan kegiatan lapangan.', models: [['pdh', 'PDH'], ['workshirt', 'Workshirt']], fabrics: ['PDH: American Drill, Japan Drill, Ripstop, Tropical Drill', 'Konsultasikan bahan sesuai model yang dipilih'], options: ['Bordir', 'Kombinasi warna atau bahan', 'Tambah saku'], size: 'kemeja' },
  { id: 'jaket', name: 'Jaket', number: '05', use: 'Komunitas / Workwear', description: 'Dari jaket kasual sampai workwear. Bahan dan lapisan dalam mengikuti model yang dipilih.', models: [['parka', 'Parka'], ['coach', 'Coach'], ['work', 'Work Jacket'], ['varsity', 'Varsity'], ['bomber', 'Bomber'], ['harrington', 'Harrington'], ['drill', 'Drill Jacket'], ['hoodie', 'Hoodie Jacket']], fabrics: ['Canvas: Work Jacket, Parka, Coach', 'Drill: Drill Jacket, Harrington, Bomber', 'Suede: Coach, Harrington, Bomber', 'Konsultasikan bahan untuk model lainnya'], options: ['Bordir', 'Furing sesuai model', 'Konsultasi kombinasi bahan'] },
  { id: 'jersey', name: 'Jersey', number: '06', use: 'Olahraga / Tim', description: 'Jersey custom untuk tim dan kegiatan olahraga.', models: [['jersey', 'Jersey']], fabrics: ['Dri-Fit Milano', 'Dri-Fit Benzema', 'Dri-Fit Waffle', 'Serena', 'Paragon'], options: ['Crew neck', 'V-neck', 'Polo collar', 'Konstruksi khusus'], size: 'kaos' },
  { id: 'rompi', name: 'Rompi', number: '07', use: 'Lapangan / Event', description: 'Rompi custom untuk kegiatan lapangan, tim, dan kepanitiaan. Letak kantong dan detail mengikuti desain yang disepakati.', models: [['rompi', 'Rompi Custom']], fabrics: ['Taslan', 'Canvas', 'Ripstop', 'Drill', 'Parasut'], options: ['Tambah kantong', 'Furing', 'Strip reflektif', 'Upgrade ritsleting', 'Bordir logo'], size: 'rompi' },
]

export const modelPrices: Record<string, number> = {
  regular: 60000,
  boxy: 85000,
  oversize: 80000,
  raglan: 65000,
  longsleeve: 75000,
  polo: 100000,
  formal: 125000,
  kasual: 110000,
  pdh: 110000,
  workshirt: 115000,
  parka: 190000,
  coach: 150000,
  work: 185000,
  varsity: 195000,
  bomber: 180000,
  harrington: 175000,
  drill: 165000,
  hoodie: 120000,
  jersey: 85000,
  rompi: 100000,
};

export const formatPrice = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

export const modelPrice = (slug: string): number | undefined => modelPrices[slug];

export const categoryStartPrice = (product: { models: readonly (readonly [string, string])[] }): number | undefined => {
  const prices = product.models.map(([slug]) => modelPrices[slug]).filter((p): p is number => typeof p === 'number');
  return prices.length ? Math.min(...prices) : undefined;
};

export const sizes = {
  kaos: { label: 'Kaos, Polo, dan Jersey', measures: [['Panjang badan', '68–82'], ['Lebar dada', '48–62'], ['Panjang lengan', '20–27']] },
  kemeja: { label: 'Kemeja dan PDH', measures: [['Panjang badan', '68–84'], ['Lebar dada', '50–64'], ['Lebar bahu', '44–58'], ['Panjang lengan', '58–68']] },
  rompi: { label: 'Rompi', measures: [['Panjang badan', '62–76'], ['Lebar dada', '52–80'], ['Lebar bahu', '40–54']] },
}

export const whatsapp = 'https://wa.me/6285929942203'
