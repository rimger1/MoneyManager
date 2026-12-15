import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { Category, Frequency, RecurringTransaction, Wallet } from '../../interfaces/finance';


function dateRange(group: AbstractControl): ValidationErrors | null {
  const { start_date, end_date } = group.value;
  return start_date && end_date && end_date < start_date ? { range: true } : null;
}

@Component({
  selector: 'app-recurring',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './recurring.component.html',
  styleUrl: './recurring.component.scss',
})
export class RecurringComponent implements OnInit {
  private api = inject(ApiServices);
  private fb = inject(FormBuilder);

  frequencies: { value: Frequency; label: string }[] = [
    { value: 'daily', label: 'Napi' },
    { value: 'weekly', label: 'Heti' },
    { value: 'monthly', label: 'Havi' },
    { value: 'yearly', label: 'Éves' },
  ];

  wallets = signal<Wallet[]>([]);
  categories = signal<Category[]>([]);
  items = signal<RecurringTransaction[]>([]);
  formOpen = signal(false);
  editId = signal<number | null>(null);
  toDelete = signal<RecurringTransaction | null>(null);
  loading = signal(true);
  success = signal('');
  error = signal('');

  form = this.fb.nonNullable.group({
    transaction_type: 'expense' as 'income' | 'expense',
    wallet_id: [0, Validators.min(1)],
    category_id: [0, Validators.min(1)],
    amount: [0, Validators.min(0.01)],
    note: '',
    frequency: 'monthly' as Frequency,
    start_date: ['', Validators.required],
    end_date: '',
  }, { validators: dateRange });

 
  rows = computed(() => [...this.items()].sort((a, b) =>
    Number(b.is_active) - Number(a.is_active)
    || (a.next_due_date ?? '9999').localeCompare(b.next_due_date ?? '9999')));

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
   
    this.api.selectAll('recurring').subscribe({
      next: res => {
        this.items.set((res as { data: RecurringTransaction[] }).data ?? []);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.items.set([]);
        this.loading.set(false);
        this.loadError(err);
      },
    });
  }

  open(item?: RecurringTransaction) {
    this.success.set('');
    this.error.set('');
    this.editId.set(item?.id ?? null);
    this.form.reset({
      transaction_type: item?.transaction_type ?? 'expense',
      wallet_id: item?.wallet_id ?? 0,
      category_id: item?.category_id ?? 0,
      amount: item ? Number(item.amount) : 0,
      note: item?.note ?? '',
      frequency: item?.frequency ?? 'monthly',
      start_date: item?.start_date ?? new Date().toLocaleDateString('sv-SE'),
      end_date: item?.end_date ?? '',
    });
    this.formOpen.set(true);
  }

  save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const id = this.editId();
    const raw = this.form.getRawValue();
    const data = { ...raw, end_date: raw.end_date || null };
    const request = id === null ? this.api.insert('recurring', data) : this.api.replace('recurring', id, data);
    request.subscribe({
      next: () => this.done('Rendszeres tranzakció elmentve.'),
      error: () => this.fail('A mentés nem sikerült.'),
    });
  }

 
  toggle(item: RecurringTransaction) {
    const active = !item.is_active;
    this.api.patch(`recurring/${item.id}/status`, { is_active: active }).subscribe({
      next: () => this.done(active ? 'Rendszeres tranzakció aktiválva.' : 'Rendszeres tranzakció szüneteltetve.'),
      error: () => this.fail('Az állapot módosítása nem sikerült.'),
    });
  }

  remove() {
    this.api.delete('recurring', this.toDelete()!.id).subscribe({
      next: () => this.done('Rendszeres tranzakció törölve.'),
      error: () => this.fail('A törlés nem sikerült.'),
    });
  }

  close() {
    this.formOpen.set(false);
    this.toDelete.set(null);
  }

  categoriesOfType() {
    return this.categories().filter(c => c.type === this.form.controls.transaction_type.value);
  }

  category(id: number) {
    return this.categories().find(c => c.ID === id);
  }

  walletName(id: number) {
    return this.wallets().find(w => w.ID === id)?.name ?? '–';
  }

  frequencyLabel(value: Frequency) {
    return this.frequencies.find(f => f.value === value)?.label ?? value;
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }

  private done(message: string) {
    this.close();
    this.error.set('');
    this.success.set(message);
    this.load();
  }

  private fail(message: string) {
    this.close();
    this.error.set(message);
  }

  private loadError(err: HttpErrorResponse) {
    if (err.status !== 404) this.error.set('Az adatok betöltése nem sikerült.');
  }
}