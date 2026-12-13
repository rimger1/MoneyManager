import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-registration',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registration.component.html',
  styleUrl: '../auth.scss',
})
export class RegistrationComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    passwd: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['', Validators.required],
  });
  show = signal(false);
  loading = signal(false);
  error = signal('');

  get longEnough() { return this.form.controls.passwd.value.length >= 8; }
  get matches() {
    const { passwd, confirm } = this.form.getRawValue();
    return !!confirm && passwd === confirm;
  }

  register() {
    if (this.form.invalid || !this.matches) return this.form.markAllAsTouched();
    this.loading.set(true);
    this.error.set('');
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { registered: 1 } }),
      error: err => {
        this.error.set(err.status === 409 ? 'Ez az e-mail-cím már foglalt.' : 'A regisztráció nem sikerült.');
        this.loading.set(false);
      },
    });
  }
}