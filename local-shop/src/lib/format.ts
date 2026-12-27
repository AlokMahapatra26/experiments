import type { OrderItem } from '../types';

export function formatRupees(paise: number): string {
  return '₹' + Math.round(paise / 100).toLocaleString('en-IN');
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = crypto.randomUUID().slice(0, 6);
  return `${base || 'item'}-${suffix}`;
}

export function generateOrderCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const num = 1000 + (bytes[0] % 9000);
  return `ORD-${num}`;
}

export function buildWhatsAppUrl(params: {
  whatsappNumber: string;
  shopName: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  totalPaise: number;
}): string {
  const lines = [
    `Hello *${params.shopName}*! I'd like to place an order:`,
    `Order ID: *${params.orderCode}*`,
    '',
    ...params.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.title} × ${item.qty} = ${formatRupees(item.pricePaise * item.qty)}`
    ),
    '',
    `*Total: ${formatRupees(params.totalPaise)}*`,
    '',
    `Name: ${params.customerName}`,
    `Phone: ${params.customerPhone}`,
    `Address: ${params.customerAddress}`,
  ];

  const cleanNumber = params.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

