import { Component, computed, effect, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { catchError, forkJoin, Observable, of, throwError } from 'rxjs';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { ApiServices } from '../../services/api.services';
import { Category, Transaction, Wallet } from '../../interfaces/finance';

Chart.register(...registerables);

interface Slice {
  label: string;
  value: number;
  color: string;
}

@Component({
  selector: 'app-statistics',
  imports: [ReactiveFormsModule],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.scss',
})
export class StatisticsComponent implements OnInit, OnDestroy {
  private api = inject(ApiServices);
  private fb = inject(FormBuilder);

  wallets = signal<Wallet[]>([]);
  categories = signal<Category[]>([]);
  transactions = signal<Transaction[]>([]);
  year = signal(new Date().getFullYear());
  balanceWalletId = signal(0);
  loading = signal(true);
  error = signal('');

  filter = this.fb.nonNullable.group({ from: '', to: '', wallet_id: 0, category_id: 0 });
  // a szűrő minden változása azonnal frissíti a grafikonokat
  private filterValue = toSignal(this.filter.valueChanges, { initialValue: this.filter.getRawValue() });

  monthlyCanvas = viewChild<ElementRef<HTMLCanvasElement>>('monthly');
  expenseCanvas = viewChild<ElementRef<HTMLCanvasElement>>('expense');
  balanceCanvas = viewChild<ElementRef<HTMLCanvasElement>>('balance');
  incomeCanvas = viewChild<ElementRef<HTMLCanvasElement>>('income');
  private charts: Record<string, Chart> = {};

  // a szűrőnek megfelelő tranzakciók
  filtered = computed(() => {
    const { from, to, wallet_id, category_id } = this.filterValue();
    return this.transactions().filter(t => {
      const day = this.day(t.date);
      return (!from || day >= from) && (!to || day <= to)
        && (!wallet_id || t.wallet_id === wallet_id)
        && (!category_id || t.category_id === category_id);
    });
  });

  years = computed(() => {
    const years = new Set(this.transactions().map(t => new Date(t.date).getFullYear()));
    years.add(new Date().getFullYear());
    return [...years].sort((a, b) => b - a);
  });

  // a hónapnevek rövid alakja, a hiányzó hónapok nullával
  monthly = computed(() => {
    const year = this.year();
    const rows = Array.from({ length: 12 }, (_, i) => ({
      label: new Date(year, i, 1).toLocaleDateString('hu-HU', { month: 'short' }),
      income: 0,
      expenses: 0,
    }));
    for (const t of this.filtered()) {
      const date = new Date(t.date);
      if (date.getFullYear() !== year) continue;
      rows[date.getMonth()][t.type === 'income' ? 'income' : 'expenses'] += Number(t.amount);
    }
    return rows;
  });

  expenseSlices = computed(() => this.slices('expense'));
  incomeSlices = computed(() => this.slices('income'));

  // a pénztárca egyenlege a mostani egyenlegből visszafelé számolva
  balanceHistory = computed(() => {
    const wallet = this.balanceWallet();
    if (!wallet) return [];
    const { from, to } = this.filterValue();
    const days = new Map<string, number>();
    for (const t of this.transactions().filter(t => t.wallet_id === wallet.ID)) {
      const day = this.day(t.date);
      days.set(day, (days.get(day) ?? 0) + (t.type === 'income' ? 1 : -1) * Number(t.amount));
    }
    const dates = [...days.keys()].sort();
    let balance = Number(wallet.balance);
    const points = dates.map(date => ({ date, balance: 0 })).reverse();
    for (const point of points) {
      point.balance = balance;
      balance -= days.get(point.date) ?? 0;
    }
    return points.reverse().filter(p => (!from || p.date >= from) && (!to || p.date <= to));
  });

  balanceWallet = computed(() => {
    const id = this.filterValue().wallet_id || this.balanceWalletId();
    return this.wallets().find(w => w.ID === id) ?? this.wallets()[0] ?? null;
  });

  income = computed(() => this.sum('income'));
  expense = computed(() => this.sum('expense'));

  // az utolsó hónap eredménye, amelyben van tranzakció
  lastMonth = computed(() => {
    const months = [...new Set(this.filtered().map(t => this.day(t.date).slice(0, 7)))].sort();
    const key = months[months.length - 1];
    if (!key) return { label: '–', result: 0 };
    const result = this.filtered()
      .filter(t => this.day(t.date).startsWith(key))
      .reduce((sum, t) => sum + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0);
    const [year, month] = key.split('-').map(Number);
    return { label: new Date(year, month - 1, 1).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' }), result };
  });

  largest = computed(() => {
    const expenses = this.filtered().filter(t => t.type === 'expense');
    return expenses.reduce<Transaction | null>((max, t) => !max || Number(t.amount) > Number(max.amount) ? t : max, null);
  });

  // az átlagok az első tranzakciótól (vagy a szűrő kezdetétől) a szűrő végéig vagy a mai napig tartanak
  span = computed(() => {
    const days = this.filtered().map(t => this.day(t.date)).sort();
    const { from, to } = this.filterValue();
    const start = new Date(from || days[0] || new Date());
    const end = new Date(to || new Date());
    const dayCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    const monthCount = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1);
    return { dayCount, monthCount };
  });

  cards = computed(() => {
    const last = this.lastMonth();
    return [
      { title: 'Összes bevétel', value: this.income(), icon: 'bi-arrow-down-circle', color: 'success' },
      { title: 'Összes kiadás', value: this.expense(), icon: 'bi-arrow-up-circle', color: 'danger' },
      { title: `Havi eredmény (${last.label})`, value: last.result, icon: 'bi-graph-up', color: last.result >= 0 ? 'success' : 'danger' },
      { title: 'Legnagyobb kiadás', value: Number(this.largest()?.amount ?? 0), icon: 'bi-cash-stack', color: 'danger' },
      { title: 'Napi átlagos kiadás', value: this.expense() / this.span().dayCount, icon: 'bi-calendar-day', color: 'warning' },
      { title: 'Havi átlagos kiadás', value: this.expense() / this.span().monthCount, icon: 'bi-calendar-month', color: 'warning' },
    ];
  });

  constructor() {
    effect(() => {
      const data = this.monthly();
      this.draw('monthly', this.monthlyCanvas(), {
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

    effect(() => {
      const data = this.expenseSlices();
      this.draw('expense', this.expenseCanvas(), this.pie('doughnut', data, 'Összes kiadás'));
    });

    effect(() => {
      const data = this.incomeSlices();
      this.draw('income', this.incomeCanvas(), this.pie('pie', data));
    });

    effect(() => {
      const data = this.balanceHistory();
      this.draw('balance', this.balanceCanvas(), {
        type: 'line',
        data: {
          labels: data.map(p => p.date.replaceAll('-', '.') + '.'),
          datasets: [{ label: 'Egyenleg', data: data.map(p => p.balance), borderColor: '#0d6efd', backgroundColor: '#0d6efd33', fill: true, tension: 0.2 }],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
    });
  }

  ngOnInit() {
    forkJoin({
      wallets: this.load<Wallet>('wallets'),
      categories: this.load<Category>('categories'),
      transactions: this.load<Transaction>('transactions'),
    }).subscribe({
      next: res => {
        this.wallets.set(res.wallets);
        this.categories.set(res.categories);
        this.transactions.set(res.transactions);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(`Hiba ${err.status}: ${err.error?.error ?? err.message}`);
        this.loading.set(false);
      },
    });
  }

  ngOnDestroy() {
    Object.values(this.charts).forEach(chart => chart.destroy());
  }

  clearFilters() {
    this.filter.reset();
  }

  // az API 404-et ad, ha még nincs adat: ez üres lista
  private load<T>(url: string) {
    return (this.api.selectAll(url) as Observable<T[]>).pipe(
      catchError((err: HttpErrorResponse) => err.status === 404 ? of([] as T[]) : throwError(() => err))
    );
  }

  private draw(key: string, canvas: ElementRef<HTMLCanvasElement> | undefined, config: ChartConfiguration) {
    this.charts[key]?.destroy();
    if (canvas) this.charts[key] = new Chart(canvas.nativeElement, config);
  }

    // a kördiagram jelmagyarázata: név – összeg (arány), a szeletekben az arány, a lyukas kör közepén az összeg
  private pie(type: 'pie' | 'doughnut', data: Slice[], center = ''): ChartConfiguration {
    const total = data.reduce((sum, s) => sum + s.value, 0);
    const percent = (value: number) =>
      `${(value / total * 100).toLocaleString('hu-HU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

    return {
      type,
      data: {
        labels: data.map(s => s.label),
        datasets: [{ data: data.map(s => s.value), backgroundColor: data.map(s => s.color) }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: window.innerWidth < 576 ? 'bottom' : 'right',
            labels: {
              usePointStyle: true,
              pointStyle: 'rectRounded',
              padding: 14,
              generateLabels: chart => data.map((s, i) => ({
                text: `${s.label} – ${this.money(s.value)} (${percent(s.value)})`,
                fillStyle: s.color,
                strokeStyle: s.color,
                pointStyle: 'rectRounded' as const,
                hidden: !chart.getDataVisibility(i),
                index: i,
              })),
            },
          },
          tooltip: { callbacks: { label: item => ` ${this.money(item.parsed)} (${percent(item.parsed)})` } },
        },
      },
      plugins: [
        {
          id: 'sliceText',
          afterDatasetsDraw: chart => {
            const ctx = chart.ctx;
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            chart.getDatasetMeta(0).data.forEach((arc, i) => {
              if (!chart.getDataVisibility(i) || data[i].value / total < 0.05) return;
              const { x, y } = arc.tooltipPosition(false);
              if (x !== null && y !== null) ctx.fillText(percent(data[i].value), x, y);
            });
            ctx.restore();
          },
        },
        {
          id: 'centerText',
          afterDraw: chart => {
            if (!center) return;
            const { left, right, top, bottom } = chart.chartArea;
            const ctx = chart.ctx;
            const x = (left + right) / 2;
            const y = (top + bottom) / 2;
            ctx.save();
            ctx.fillStyle = getComputedStyle(chart.canvas).color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = 'bold 18px sans-serif';
            ctx.fillText(this.money(total), x, y - 10);
            ctx.font = '13px sans-serif';
            ctx.fillText(center, x, y + 12);
            ctx.restore();
          },
        },
      ],
    };
  }

  // a tranzakciók összege kategóriánként, a legnagyobbal kezdve
  private slices(type: 'income' | 'expense'): Slice[] {
    const totals = new Map<number, number>();
    for (const t of this.filtered().filter(t => t.type === type)) {
      totals.set(t.category_id, (totals.get(t.category_id) ?? 0) + Number(t.amount));
    }
    return [...totals.entries()]
      .map(([id, value]) => {
        const category = this.categories().find(c => c.ID === id);
        return { label: category?.name ?? '–', value, color: category?.color ?? '#6c757d' };
      })
      .sort((a, b) => b.value - a.value);
  }

  private sum(type: 'income' | 'expense') {
    return this.filtered().filter(t => t.type === type).reduce((total, t) => total + Number(t.amount), 0);
  }

  // az API dátuma ISO formátumú, a szűrő yyyy-MM-dd; a helyi nap kell
  private day(date: string) {
    return new Date(date).toLocaleDateString('sv-SE');
  }

  categoryName(id: number) {
    return this.categories().find(c => c.ID === id)?.name ?? '–';
  }

  money(value: number | string) {
    return `${Number(value).toLocaleString('hu-HU', { maximumFractionDigits: 2 })} Ft`;
  }
}