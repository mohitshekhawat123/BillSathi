import type { Category, Kind } from '@prisma/client';
import { ProviderError, type BbpsProvider, type Biller, type ValidateInput } from './types';

function biller(category: Category, name: string, ...kinds: Kind[]): Biller {
  const manual = kinds.includes('MANUAL');
  return {
    category, billerId: 'mock-' + category.toLowerCase(), providerName: 'Mock ' + name, kinds,
    mode: manual ? 'MANUAL_ONLY' : 'SUPPORTED', requiredFields: manual ? [] : ['consumerNumber'],
  };
}
const directory = [
  biller('ELECTRICITY', 'Power', 'POSTPAID'),
  biller('BROADBAND', 'Wi-Fi', 'PREPAID', 'POSTPAID'),
  biller('MOBILE', 'Mobile', 'PREPAID', 'POSTPAID'),
  biller('DTH', 'DTH', 'PREPAID'),
  biller('WATER', 'Water', 'MANUAL'),
];

export class MockBbpsProvider implements BbpsProvider {
  async listBillers(category: Category) {
    return directory.filter(b => b.category === category);
  }
  async validateConsumer(input: ValidateInput) {
    const match = directory.find(b => b.category === input.category &&
      (input.billerId ? input.billerId === b.billerId : input.providerName === b.providerName));
    if (!match || match.mode === 'MANUAL_ONLY' || input.kind === 'MANUAL')
      throw new ProviderError('MANUAL_ONLY');
    if (!match.kinds.includes(input.kind)) throw new ProviderError('UNSUPPORTED_KIND');
    if (!/^[0-9]{6,16}$/.test(input.consumerNumber) || /^0+$/.test(input.consumerNumber))
      throw new ProviderError('INVALID_CONSUMER');
    return match;
  }
  async fetchBill(input: ValidateInput) {
    await this.validateConsumer(input);
    const dueDate = new Date();
    dueDate.setUTCDate(dueDate.getUTCDate() + 7);
    dueDate.setUTCHours(0, 0, 0, 0);
    return { amountPaise: 42000 + Number(input.consumerNumber.slice(-2)) * 100,
      dueDate, expiresAt: new Date(Date.now() + 900000) };
  }
  async fetchPlans(input: ValidateInput) {
    await this.validateConsumer(input);
    const catalogExpiresAt = new Date(Date.now() + 3600000);
    const benefits = input.category === 'DTH' ? '120 channels' : '2 GB per day';
    return [
      { providerPlanId: 'basic', pricePaise: 29900, validityDays: 28, benefits, catalogExpiresAt },
      { providerPlanId: 'extended', pricePaise: 79900, validityDays: 84, benefits, catalogExpiresAt },
    ];
  }
}
export function provider(name = process.env.BBPS_PROVIDER): BbpsProvider {
  if (name === 'mock') return new MockBbpsProvider();
  throw new Error('BBPS provider not configured. Set BBPS_PROVIDER=mock.');
}
