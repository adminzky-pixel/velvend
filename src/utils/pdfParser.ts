export interface ParsedPOData {
  poNumber: string;
  outletName: string;
  deliveryDate: string; // YYYY-MM-DD
  vendorName: string;
  isTransferOrder: boolean;
}

// Normalisasi nama vendor (menghapus PT, CV, UD, tanda baca)
export function normalizeVendorName(name: string): string {
  return name
    .toUpperCase()
    .replace(/\b(PT|CV|UD|PD|TBK|PERSERO|FIRMA)\b\.?/g, '')
    .replace(/[^A-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchVendorFromMaster(rawName: string, masterVendors: any[]) {
  const cleanRaw = normalizeVendorName(rawName);
  if (!cleanRaw) return null;

  return (
    masterVendors.find((v) => normalizeVendorName(v.name) === cleanRaw) ||
    masterVendors.find(
      (v) =>
        normalizeVendorName(v.name).includes(cleanRaw) ||
        cleanRaw.includes(normalizeVendorName(v.name))
    ) ||
    null
  );
}

// Ekstraksi informasi dari nama file PDF standar
export function parsePOFilename(filename: string): ParsedPOData {
  const cleanName = filename.replace(/\.pdf$/i, '');
  const parts = cleanName.split('-');

  // Format standar: PO-KGS-2026-07-0002-01-GiggleBox Kings-06-07-2026-AMANAH SUPPLIER
  let poNumber = '';
  let outletName = '';
  let deliveryDate = new Date().toISOString().split('T')[0];
  let vendorName = '';

  const isTransferOrder = cleanName.toUpperCase().startsWith('TO-');

  if (parts.length >= 9) {
    poNumber = parts.slice(0, 5).join('-');
    outletName = parts[5].trim();
    const day = parts[6];
    const month = parts[7];
    const year = parts[8];
    if (year && month && day && year.length === 4) {
      deliveryDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    vendorName = parts.slice(9).join('-').trim();
  }

  return { poNumber, outletName, deliveryDate, vendorName, isTransferOrder };
}

// Helper Salam Real-Time & Direct WhatsApp
export function getGreetingTime(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Pagi';
  if (hour >= 11 && hour < 15) return 'Siang';
  if (hour >= 15 && hour < 18) return 'Sore';
  return 'Malam';
}

export function openWhatsAppDirect(contact: string, message: string) {
  const encoded = encodeURIComponent(message);
  // Jika link grup WA
  if (contact.startsWith('http')) {
    window.open(contact, '_blank', 'noopener,noreferrer');
    return;
  }
  // Format nomor HP ke 62...
  let phone = contact.replace(/[^0-9]/g, '');
  if (phone.startsWith('0')) phone = '62' + phone.slice(1);

  const url = phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
