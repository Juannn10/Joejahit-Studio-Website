export const unsureCategory = 'Belum yakin';
export const quoteLimits = { model: 80, city: 80, notes: 600 };

export function quotePrefill(search: string, categories: readonly string[]) {
  const params = new URLSearchParams(search);
  const category = params.get('produk') ?? '';
  const bounded = (key: string, limit: number) =>
    (params.get(key) ?? '').trim().slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');

  return {
    category: categories.includes(category) ? category : '',
    model: bounded('model', quoteLimits.model),
    notes: bounded('catatan', quoteLimits.notes),
  };
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

type Quote = Record<'category' | 'model' | 'quantity' | 'city' | 'date' | 'notes', string>;

export function validateQuote(quote: Quote, categories: readonly string[], today = localDate()): [keyof Quote, string] | undefined {
  if (!categories.includes(quote.category)) return ['category', 'Pilih kategori dari daftar.'];
  if (!/^\d+$/.test(quote.quantity) || !Number.isSafeInteger(Number(quote.quantity)) || Number(quote.quantity) < 1) {
    return ['quantity', 'Masukkan jumlah dalam bilangan bulat positif.'];
  }
  if (!quote.city.trim() || quote.city.length > quoteLimits.city) return ['city', 'Isi kota tujuan dengan maksimal 80 karakter.'];
  if (quote.model.length > quoteLimits.model) return ['model', 'Model maksimal 80 karakter.'];
  if (quote.notes.length > quoteLimits.notes) return ['notes', 'Catatan maksimal 600 karakter.'];
  if (quote.date) {
    const parsed = new Date(`${quote.date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(quote.date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== quote.date || quote.date < today) {
      return ['date', 'Pilih tanggal yang valid, mulai hari ini.'];
    }
  }
}

export function quoteUrl(contact: string, quote: Quote) {
  const url = new URL(contact);
  const details = [
    `Kategori: ${quote.category}`,
    quote.model.trim() && `Model: ${quote.model.trim()}`,
    `Jumlah: ${Number(quote.quantity)} pcs`,
    `Kota tujuan: ${quote.city.trim()}`,
    quote.date && `Target tanggal: ${quote.date}`,
    quote.notes.trim() && `Catatan: ${quote.notes.trim()}`,
  ].filter(Boolean).join('\n');
  url.searchParams.set('text', `Halo Joejahit, saya ingin meminta penawaran.\n\n${details}`);
  return url.href;
}
