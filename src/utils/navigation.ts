export const tabs = ['Home', 'Bills', 'Notes'] as const;
export type Tab = typeof tabs[number];

export type Screen = {
  name: 'add' | 'settings' | 'bill' | 'billForm' | 'paid' | 'amount' | 'note' | 'backup' | 'lock';
  key?: string;
  template?: string;
  startLookup?: boolean;
};
