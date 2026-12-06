export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatShortDate(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const STORE_INFO = {
  brandName: 'BRO TECH',
  tagline: 'TECHNOLOGY. INNOVATION. DISCOVERY.',
  subTagline: 'Tech for Better Tomorrow',
  city: 'Jaleswar',
  district: 'Balasore',
  state: 'Odisha',
  postalCode: '756032',
  address: 'Station Bazar, Jaleswar, Near Bharat Petroleum, Balasore, Odisha - 756032',
  phones: ['+91 8847806091', '+91 6372333303'],
  email: 'support@brotech.in',
  tradeMode: 'Retail & Wholesale • All Over Odisha & Pan-India Delivery',
};
