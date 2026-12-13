import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { Transaction, Wallet } from '../../interfaces/finance';

@Component({
  selector: 'app-wallets',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './wallets.component.html',
  styleUrl: './wallets.component.scss',
})
export class WalletsComponent implements OnInit {
  private api = inject(ApiServices);

  wallets = signal<Wallet[]>([]);
  transactions = signal<Transaction[]>([]);
  selected = signal<Wallet | null>(null);
  toDelete = signal<Wallet | null>(null);
  formOpen = signal(false);
  editId = signal<number | null>(null);
  loading = signal(true);
  success = signal('');
  error = signal('');

  form = inject(FormBuilder).nonNullable.group({
    wallet_name: ['', Validators.required],
    wallet_description: ['', Validators.required],
    wallet_balance: [1, Validators.required],
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.selectAll('wallets').subscribe({
      next: res => {
        this.wallets.set(res as Wallet[]);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) this.wallets.set([]);
        else this.error.set('A pénztárcák betöltése nem sikerült.');
        this.loading.set(false);
      },
    });
  }

  open(wallet?: Wallet) {
    this.success.set('');
    this.error.set('');
    this.editId.set(wallet?.ID ?? null);
    this.form.reset({
      wallet_name: wallet?.name ?? '',
      wallet_description: wallet?.description ?? '',
      wallet_balance: wallet ? Number(wallet.balance) : 1,
    });
    // az API új pénztárcánál nem fogad el 0 egyenleget
    const balance = this.form.controls.wallet_balance;
    balance.setValidators([Validators.required, Validators.min(wallet ? 0 : 0.01)]);
    balance.updateValueAndValidity();
    this.formOpen.set(true);
  }

  save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const id = this.editId();
    const data = this.form.getRawValue();
    const request = id === null ? this.api.insert('wallets/new', data) : this.api.update('wallets', id, data);
    request.subscribe({
      next: () => this.done('Pénztárca elmentve.'),
      error: () => this.fail('A mentés nem sikerült.'),
    });
  }

  remove() {
    this.api.delete('wallets', this.toDelete()!.ID).subscribe({
      next: () => this.done('Pénztárca törölve.'),
      error: () => this.fail('A törlés nem sikerült. Lehet, hogy tartoznak hozzá tranzakciók.'),
    });
  }

  show(wallet: Wallet) {
    this.selected.set(wallet);
    this.transactions.set([]);
    this.api.selectAll(`transactions/wallet/${wallet.ID}`).subscribe({
      next: res => {
        if (this.selected()?.ID === wallet.ID) this.transactions.set(res as Transaction[]);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status !== 404) this.error.set('A tranzakciók betöltése nem sikerült.');
      },
    });
  }

  close() {
    this.formOpen.set(false);
    this.toDelete.set(null);
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }

  private done(message: string) {
    this.close();
    this.selected.set(null);
    this.error.set('');
    this.success.set(message);
    this.load();
  }

  private fail(message: string) {
    this.close();
    this.error.set(message);
  }
}