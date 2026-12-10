export const tabs = ['Home', 'Bills', 'Khata', 'Notes'] as const;
export type Tab = typeof tabs[number];

export type Screen = {
  name: 'add' | 'settings' | 'accounts' | 'account' | 'correct' | 'bill' | 'billForm'
    | 'paid' | 'amount' | 'entry' | 'entryForm' | 'note' | 'categories' | 'summary' | 'backup' | 'lock';
  key?: string;
  template?: string;
};
