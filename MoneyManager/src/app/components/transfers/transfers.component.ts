import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { Transfer, Wallet } from '../../interfaces/finance';

@Component({
  selector: 'app-transfers',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './transfers.component.html',
  styleUrl: './transfers.component.scss',
})
export class TransfersComponent implements OnInit {
  private api = inject(ApiServices);

  wallets = signal<Wallet[]>([]);
  transfers = signal<Transfer[]>([]);
  loading = signal(true);
  saving = signal(false);
  success = signal('');
  error = signal('');

  form = inject(FormBuilder).nonNullable.group(
    {
      sender_wallet_id: [0, Validators.min(1)],
      receiver_wallet_id: [0, Validators.min(1)],
      amount: [0, Validators.min(0.01)],
    },
    { validators: (g: AbstractControl) =>
        g.value.sender_wallet_id && g.value.sender_wallet_id === g.value.receiver_wallet_id ? { same: true } : null }
  );

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.selectAll('wallets').subscribe({
      next: res => this.wallets.set(res as Wallet[]),
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) this.wallets.set([]);
        else this.error.set('A pénztárcák betöltése nem sikerült.');
      },
    });
    this.api.selectAll('transfers').subscribe({
      next: res => {
        this.transfers.set((res as Transfer[]).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)));
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) this.transfers.set([]);
        else this.error.set('Az átvezetések betöltése nem sikerült.');
        this.loading.set(false);
      },
    });
  }

  send() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.saving.set(true);
    this.success.set('');
    this.error.set('');
    this.api.insert('transfers', this.form.getRawValue()).subscribe({
      next: () => {
        this.success.set('Sikeres átvezetés.');
        this.form.reset({ sender_wallet_id: 0, receiver_wallet_id: 0, amount: 0 });
        this.saving.set(false);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 400 ? 'Nincs elég egyenleg a forráspénztárcában.' : 'Az átvezetés nem sikerült.');
        this.saving.set(false);
      },
    });
  }

  walletName(id: number) {
    return this.wallets().find(w => w.ID === id)?.name ?? '–';
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }
}