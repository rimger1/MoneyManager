import { Component, computed, effect, ElementRef, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, Observable, of, throwError } from 'rxjs';
import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
import { ApiServices } from '../../services/api.services';
import { Category, MonthlyResult, Transaction, Wallet } from '../../interfaces/finance';

Chart.register(BarController, BarElement, CategoryScale, Legend, LinearScale, Tooltip);

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit, OnDestroy {
  wallets = signal<Wallet[]>([]);
  transactions = signal<Transaction[]>([]);
  categories = signal<Category[]>([]);
  months = signal<MonthlyResult[]>([]);
  selected = signal<Wallet | null>(null);
  loading = signal(true);
  error = signal('');

  canvas = viewChild<ElementRef<HTMLCanvasElement>>('chart');
  private chart?: Chart;

  // az elmúlt hat hónap, a hiányzó hónapok nullával
  lastSix = computed(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = this.months().find(m => m.month === key);
      return {
        label: d.toLocaleDateString('hu-HU', { month: 'short' }),
        income: Number(row?.income ?? 0),
        expenses: Number(row?.expenses ?? 0),
      };
    });
  });

  cards = computed(() => {
    const { income, expenses } = this.lastSix()[5];
    const total = this.wallets().reduce((sum, w) => sum + Number(w.balance), 0);
    return [
      { title: 'Összes egyenleg', value: total, icon: 'bi-wallet2', color: 'primary' },
      { title: 'Havi bevétel', value: income, icon: 'bi-arrow-down-circle', color: 'success' },
      { title: 'Havi kiadás', value: expenses, icon: 'bi-arrow-up-circle', color: 'danger' },
      { title: 'Havi eredmény', value: income - expenses, icon: 'bi-graph-up', color: income >= expenses ? 'success' : 'danger' },
    ];
  });

  latest = computed(() => {
    const wallet = this.selected();
    return this.transactions()
      .filter(t => !wallet || t.wallet_id === wallet.ID)
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 10);
  });

  constructor(private api: ApiServices) {
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      const data = this.lastSix();
      if (!canvas) return;
      this.chart?.destroy();
      this.chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: data.map(m => m.label),
          datasets: [
            { label: 'Bevétel', data: data.map(m => m.income), backgroundColor: '#198754' },
            { label: 'Kiadás', data: data.map(m => m.expenses), backgroundColor: '#dc3545' },
          ],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
    });
  }

  ngOnInit() {
    forkJoin({
      wallets: this.load<Wallet>('wallets'),
      transactions: this.load<Transaction>('transactions'),
      categories: this.load<Category>('categories'),
      months: this.load<MonthlyResult>('statistics/monthly-result'),
    }).subscribe({
      next: res => {
        this.wallets.set(res.wallets);
        this.transactions.set(res.transactions);
        this.categories.set(res.categories);
        this.months.set(res.months);
        this.loading.set(false);
      },
        error: (err: HttpErrorResponse) => {
        this.error.set(`Hiba ${err.status}: ${err.url} | ${err.error?.error ?? err.message}`);
        this.loading.set(false);
      },
    });
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }

  // az API 404-et ad, ha még nincs adat: ez üres lista
  private load<T>(url: string) {
    return (this.api.selectAll(url) as Observable<T[]>).pipe(
      catchError((err: HttpErrorResponse) => err.status === 404 ? of([] as T[]) : throwError(() => err))
    );
  }

  select(wallet: Wallet) {
    this.selected.set(this.selected()?.ID === wallet.ID ? null : wallet);
  }

  categoryName(id: number) {
    return this.categories().find(c => c.ID === id)?.name ?? '–';
  }

  walletName(id: number) {
    return this.wallets().find(w => w.ID === id)?.name ?? '–';
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }
}