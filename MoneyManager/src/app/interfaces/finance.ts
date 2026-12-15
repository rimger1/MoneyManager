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

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringTransaction {
  id: number;
  wallet_id: number;
  category_id: number;
  transaction_type: 'income' | 'expense';
  amount: string;
  note: string | null;
  frequency: Frequency;
  start_date: string;
  end_date: string | null;
  next_due_date: string | null;
  is_active: number;
}

export interface Transfer {
  id: number;
  source_wallet_id: number;
  target_wallet_id: number;
  amount: string;
  date: string;
  description: string;
}