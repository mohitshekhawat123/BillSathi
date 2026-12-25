import type { IconName } from './AppIcon';

const billIcons: Record<string, IconName> = {
  'Credit card': 'card', 'Loan EMI': 'bank', 'School fees': 'school', Electricity: 'electricity', Water: 'water', 'Wi-Fi': 'wifi', Gas: 'gas', Mobile: 'mobile',
  DTH: 'dth', Rent: 'rent', Maintenance: 'maintenance', Maid: 'maid', Insurance: 'insurance',
};
export const billIcon = (category: string): IconName => billIcons[category] ?? 'bills';
