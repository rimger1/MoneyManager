import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { AuthService } from '../../services/auth.service';
import { Category } from '../../interfaces/finance';

@Component({
  selector: 'app-categories',
  imports: [ReactiveFormsModule],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss',
})
export class CategoriesComponent implements OnInit {
  private api = inject(ApiServices);
  private authService = inject(AuthService);

  categories = signal<Category[]>([]);
  formOpen = signal(false);
  editId = signal<number | null>(null);
  toDelete = signal<Category | null>(null);
  success = signal('');
  error = signal('');

  icons = ['bi-briefcase', 'bi-cash-coin', 'bi-gift', 'bi-piggy-bank', 'bi-basket', 'bi-house', 'bi-car-front',
    'bi-fuel-pump', 'bi-lightning', 'bi-cup-straw', 'bi-heart-pulse', 'bi-controller', 'bi-bag', 'bi-airplane', 'bi-book', 'bi-tag'];

  groups = computed(() => [
    { title: 'Bevételi kategóriák', items: this.categories().filter(c => c.type === 'income') },
    { title: 'Kiadási kategóriák', items: this.categories().filter(c => c.type === 'expense') },
  ]);

  form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    type: 'expense' as 'income' | 'expense',
    color: '#0d6efd',
    icon: 'bi-tag',
  });

  ngOnInit() {
    this.load();
  }

  load() {
    const userId = this.authService.currentUser?.id;
    this.api.selectAll('categories').subscribe({
      // a backend mindenkiét visszaadja, ezért itt szűrünk a sajátra
      next: (res: any) => this.categories.set(res.filter((c: any) => c.user_id === userId)),
      error: () => this.error.set('A kategóriák betöltése nem sikerült.'),
    });
  }

  open(category?: Category) {
    this.success.set('');
    this.error.set('');
    this.editId.set(category?.ID ?? null);
    this.form.reset({
      name: category?.name ?? '',
      type: category?.type ?? 'expense',
      color: category?.color ?? '#0d6efd',
      icon: category?.icon ?? 'bi-tag',
    });
    this.formOpen.set(true);
  }

  save() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const userId = this.authService.currentUser?.id;
    if (!userId) return this.fail('Hiányzik a felhasználó azonosítója. Jelentkezz be újra.');

    const id = this.editId();
    const data = { ...this.form.getRawValue(), user_id: userId };
    const request = id === null ? this.api.insert('categories', data) : this.api.replace('categories', id, data);
    request.subscribe({
      next: () => this.done('Kategória elmentve.'),
      error: () => this.fail('A mentés nem sikerült.'),
    });
  }

  remove() {
    this.api.delete('categories', this.toDelete()!.ID).subscribe({
      next: () => this.done('Kategória törölve.'),
      error: () => this.fail('A törlés nem sikerült. Lehet, hogy tartozik hozzá tranzakció.'),
    });
  }

  close() {
    this.formOpen.set(false);
    this.toDelete.set(null);
  }

  private done(message: string) {
    this.close();
    this.success.set(message);
    this.load();
  }

  private fail(message: string) {
    this.close();
    this.error.set(message);
  }
}