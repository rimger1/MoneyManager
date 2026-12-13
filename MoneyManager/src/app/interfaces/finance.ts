export interface Wallet {
  ID: number;
  name: string;
  description: string;
  balance: string;
}

export interface Category {
  ID: number;
  name: string;
  type: 'income' | 'expense';
  icon: string;
}

export interface Transaction {
  id: number;
  wallet_id: number;
  category_id: number;
  type: 'income' | 'expense';
  amount: string;
  description: string;
  date: string;
}

export interface MonthlyResult {
  month: string;
  income: string;
  expenses: string;
}

export interface Category {
  ID: number;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
}