import { Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { Calendar, EventInput } from '@fullcalendar/core';
import huLocale from '@fullcalendar/core/locales/hu';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { ApiServices } from '../../services/api.services';
import { Category, Transaction, Wallet } from '../../interfaces/finance';

@Component({
  selector: 'app-calendar',
  imports: [ReactiveFormsModule],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.scss',
})
export class CalendarComponent implements OnInit, OnDestroy {
  private api = inject(ApiServices);

  host = viewChild.required<ElementRef<HTMLElement>>('calendar');
  private calendar?: Calendar;

  wallets: Wallet[] = [];
  categories: Category[] = [];
  formOpen = signal(false);
  confirmDelete = signal(false);
  editId = signal<number | null>(null);
  success = signal('');
  error = signal('');

  form = inject(FormBuilder).nonNullable.group({
    type: 'expense' as 'income' | 'expense',
    wallet_id: [0, Validators.min(1)],
    category_id: [0, Validators.min(1)],
    amount: [0, Validators.min(0.01)],
    date: ['', Validators.required],
    description: '',
  });

  constructor() {
    // típusváltáskor a kategória újra választandó
    this.form.controls.type.valueChanges.subscribe(() => this.form.controls.category_id.setValue(0));
  }

  ngOnInit() {
    forkJoin({
      wallets: this.api.selectAll('wallets').pipe(catchError(() => of([]))),
      categories: this.api.selectAll('categories').pipe(catchError(() => of([]))),
    }).subscribe(res => {
      this.wallets = res.wallets as Wallet[];
      this.categories = res.categories as Category[];
      this.calendar = new Calendar(this.host().nativeElement, {
        plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
        locales: [huLocale],
        locale: 'hu',
        firstDay: 1,
        height: 'auto',
        initialView: 'dayGridMonth',
        headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' },
        dateClick: info => this.open(undefined, info.dateStr.slice(0, 10)),
        eventClick: info => this.open(info.event.extendedProps['row'] as Transaction),
        // a nézet váltásakor automatikusan újratölt
        events: (info, success, failure) => {
          this.api.insert('calendar', {
            table: 'transactions',
            startDate: info.start.toISOString().slice(0, 19).replace('T', ' '),
            endDate: info.end.toISOString().slice(0, 19).replace('T', ' '),
          }).subscribe({
            next: rows => success((rows as Transaction[]).map(r => this.toEvent(r))),
            error: err => { this.error.set('A naptár betöltése nem sikerült.'); failure(err); },
          });
        },
      });
      this.calendar.render();
    });
  }

  ngOnDestroy() {
    this.calendar?.destroy();
  }

  categoriesFor() {
    return this.categories.filter(c => c.type === this.form.controls.type.value);
  }

  open(row?: Transaction, date = '') {
    this.success.set('');
    this.error.set('');
    this.confirmDelete.set(false);
    this.editId.set(row?.id ?? null);
    this.form.reset({
      type: row?.type ?? 'expense',
      wallet_id: row?.wallet_id ?? this.wallets[0]?.ID ?? 0,
      category_id: row?.category_id ?? 0,
      amount: row ? Number(row.amount) : 0,
      date: row ? this.ymd(new Date(row.date)) : date,
      description: row?.description ?? '',
    });
    this.formOpen.set(true);
  }

  save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const id = this.editId();
    const data = this.form.getRawValue();
    const request = id === null ? this.api.insert('transactions', data) : this.api.update('transactions', id, data);
    request.subscribe({
      next: () => this.done('Tranzakció elmentve.'),
      error: () => this.fail('A mentés nem sikerült.'),
    });
  }

  remove() {
    this.api.delete('transactions', this.editId()!).subscribe({
      next: () => this.done('Tranzakció törölve.'),
      error: () => this.fail('A törlés nem sikerült.'),
    });
  }

  close() {
    this.formOpen.set(false);
  }

  private done(message: string) {
    this.close();
    this.success.set(message);
    this.calendar?.refetchEvents();
  }

  private fail(message: string) {
    this.close();
    this.error.set(message);
  }

  private toEvent(t: Transaction): EventInput {
    const income = t.type === 'income';
    const category = this.categories.find(c => c.ID === t.category_id)?.name ?? '';
    const amount = Number(t.amount).toLocaleString('hu-HU', { maximumFractionDigits: 2 });
    return {
      id: String(t.id),
      title: `${income ? '+' : '−'}${amount} Ft ${t.description || category}`,
      start: this.ymd(new Date(t.date)),
      allDay: true,
      color: income ? '#198754' : '#dc3545',
      extendedProps: { row: t },
    };
  }

  private ymd(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}