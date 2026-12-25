import type { Category, Kind } from '@prisma/client';

export type Biller = {
  billerId: string;
  providerName: string;
  category: Category;
  kinds: Kind[];
  requiredFields: string[];
  mode: 'SUPPORTED' | 'MANUAL_ONLY';
};
export type ValidateInput = {
  category: Category;
  kind: Kind;
  billerId?: string;
  providerName: string;
  consumerNumber: string;
};
export type BillFetchResult = { amountPaise: number; dueDate: Date; expiresAt: Date };
export type RechargePlanResult = {
  providerPlanId: string; pricePaise: number; validityDays: number; benefits: string; catalogExpiresAt: Date;
};
export class ProviderError extends Error {}
export interface BbpsProvider {
  listBillers(category: Category): Promise<Biller[]>;
  validateConsumer(input: ValidateInput): Promise<Biller>;
  fetchBill(input: ValidateInput): Promise<BillFetchResult>;
  fetchPlans(input: ValidateInput): Promise<RechargePlanResult[]>;
}
