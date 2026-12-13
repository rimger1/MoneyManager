import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { Category, Transaction, Wallet } from '../../interfaces/finance';

@Component({
  selector: 'app-transactions',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.scss',
})
export class TransactionsComponent implements OnInit {
  private api = inject(ApiServices);
  private fb = inject(FormBuilder);

  wallets = signal<Wallet[]>([]);
  categories = signal<Category[]>([]);
  rows = signal<Transaction[]>([]);
  search = signal('');
  sortBy = signal<'date' | 'amount'>('date');
  asc = signal(false);
  page = signal(1);
  formOpen = signal(false);
  editId = signal<number | null>(null);
  toDelete = signal<Transaction | null>(null);
  success = signal('');
  error = signal('');

  filter = this.fb.nonNullable.group({ from: '', to: '', wallet_id: 0, category_id: 0, type: '' });

  form = this.fb.nonNullable.group({
    type: 'expense' as 'income' | 'expense',
    wallet_id: [0, Validators.min(1)],
    category_id: [0, Validators.min(1)],
    amount: [0, Validators.min(0.01)],
    date: ['', Validators.required],
    description: '',
  });

  filtered = computed(() => {
    const text = this.search().toLowerCase();
    const key = this.sortBy();
    const direction = this.asc() ? 1 : -1;
    const value = (t: Transaction) => key === 'date' ? Date.parse(t.date) : Number(t.amount);
    return this.rows()
      .filter(t => (t.description ?? '').toLowerCase().includes(text))
      .sort((a, b) => (value(a) - value(b)) * direction);
  });

  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / 10)));
  current = computed(() => Math.min(this.page(), this.pages()));
  visible = computed(() => this.filtered().slice((this.current() - 1) * 10, this.current() * 10));
  income = computed(() => this.sum('income'));
  expense = computed(() => this.sum('expense'));

  ngOnInit() {
    this.api.selectAll('wallets').subscribe({
      next: res => this.wallets.set(res as Wallet[]),
      error: (err: HttpErrorResponse) => this.loadError(err),
    });
    this.api.selectAll('categories').subscribe({
      next: res => this.categories.set(res as Category[]),
      error: (err: HttpErrorResponse) => this.loadError(err),
    });
    this.load();
  }

  load() {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(this.filter.getRawValue())) {
      if (value) params = params.set(key, value);
    }
    this.api.selectAll('transactions', params).subscribe({
      next: res => this.rows.set(res as Transaction[]),
      error: (err: HttpErrorResponse) => {
        this.rows.set([]);
        this.loadError(err);
      },
    });
  }

  apply() {
    this.page.set(1);
    this.load();
  }

  clearFilters() {
    this.filter.reset();
    this.search.set('');
    this.apply();
  }

  sort(key: 'date' | 'amount') {
    this.asc.set(this.sortBy() === key ? !this.asc() : false);
    this.sortBy.set(key);
  }

  open(t?: Transaction) {
    this.success.set('');
    this.error.set('');
    this.editId.set(t?.id ?? null);
    this.form.reset({
      type: t?.type ?? 'expense',
      wallet_id: t?.wallet_id ?? 0,
      category_id: t?.category_id ?? 0,
      amount: t ? Number(t.amount) : 0,
      date: (t ? new Date(t.date) : new Date()).toLocaleDateString('sv-SE'),
      description: t?.description ?? '',
    });
    this.formOpen.set(true);
  }

  save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const id = this.editId();
    const data = this.form.getRawValue();
    const request = id === null ? this.api.insert('transactions', data) : this.api.replace('transactions', id, data);
    request.subscribe({
      next: () => this.done('Tranzakció elmentve.'),
      error: () => this.error.set('A mentés nem sikerült.'),
    });
  }

  remove() {
    this.api.delete('transactions', this.toDelete()!.id).subscribe({
      next: () => this.done('Tranzakció törölve.'),
      error: () => {
        this.toDelete.set(null);
        this.error.set('A törlés nem sikerült.');
      },
    });
  }

  categoriesOfType() {
    return this.categories().filter(c => c.type === this.form.controls.type.value);
  }

  category(id: number) {
    return this.categories().find(c => c.ID === id);
  }

  walletName(id: number) {
    return this.wallets().find(w => w.ID === id)?.name ?? '–';
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }

  private sum(type: 'income' | 'expense') {
    return this.filtered().filter(t => t.type === type).reduce((s, t) => s + Number(t.amount), 0);
  }

  private done(message: string) {
    this.formOpen.set(false);
    this.toDelete.set(null);
    this.error.set('');
    this.success.set(message);
    this.load();
  }

  private loadError(err: HttpErrorResponse) {
    if (err.status !== 404) this.error.set('Az adatok betöltése nem sikerült.');
  }
}