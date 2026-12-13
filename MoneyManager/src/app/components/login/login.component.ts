import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: '../auth.scss',
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  registered = inject(ActivatedRoute).snapshot.queryParamMap.has('registered');

  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    passwd: ['', Validators.required],
    remember: false,
  });
  show = signal(false);
  loading = signal(false);
  error = signal('');

  login() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const { email, passwd, remember } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.login({ email, passwd }).subscribe({
      next: (res: any) => {
        this.auth.saveToken(res.token, remember);
        this.router.navigate(['/dashboard']);
      },
      error: err => {
        this.error.set(err.status === 401 ? 'Hibás e-mail-cím vagy jelszó.' : 'A bejelentkezés nem sikerült.');
        this.loading.set(false);
      },
    });
  }
}