import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiServices } from '../../services/api.services';
import { AuthService } from '../../services/auth.service';
import { Profile } from '../../interfaces/profile';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  private api = inject(ApiServices);
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);

  profile = signal<Profile | null>(null);
  success = signal('');
  error = signal('');
  visible = signal<string[]>([]);

  form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  passwordForm = this.fb.nonNullable.group({
    oldPasswd: ['', Validators.required],
    newPasswd: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['', Validators.required],
  });

  passwordFields = [
    { name: 'oldPasswd', label: 'Aktuális jelszó', placeholder: 'Aktuális jelszó' },
    { name: 'newPasswd', label: 'Új jelszó', placeholder: 'Új jelszó (minimum 8 karakter)' },
    { name: 'confirm', label: 'Új jelszó megerősítése', placeholder: 'Új jelszó megerősítése' },
  ] as const;

  ngOnInit() {
    const user = this.authService.currentUser;
    if (user) this.show({ username: user.username, email: user.email });

    this.api.selectAll('auth/profile').subscribe({
      next: (res: any) => this.show(res.user),
      error: () => this.error.set('A profil betöltése nem sikerült.'),
    });
  }

  save() {
    this.clear();
    if (this.form.invalid) return this.form.markAllAsTouched();
    const data = this.form.getRawValue();
    this.api.put('auth/profile', data).subscribe({
      next: () => {
        this.show({ ...this.profile(), ...data });
        this.authService.updateUser(data);
        this.success.set('A profil elmentve.');
      },
      error: (err: HttpErrorResponse) => this.error.set(err.error?.error ?? 'A mentés nem sikerült.'),
    });
  }

  changePassword() {
    this.clear();
    if (this.passwordForm.invalid) return this.passwordForm.markAllAsTouched();
    const data = this.passwordForm.getRawValue();
    if (data.newPasswd !== data.confirm) return this.error.set('A két új jelszó nem egyezik.');
    this.api.put('auth/password', data).subscribe({
      next: () => {
        this.passwordForm.reset();
        this.success.set('A jelszó módosítva.');
      },
      error: (err: HttpErrorResponse) => this.error.set(err.error?.error ?? 'A módosítás nem sikerült.'),
    });
  }

  cancel() {
    const profile = this.profile();
    if (profile) this.show(profile);
    this.clear();
  }

  cancelPassword() {
    this.passwordForm.reset();
    this.clear();
  }

  toggle(name: string) {
    this.visible.update(list => list.includes(name) ? list.filter(n => n !== name) : [...list, name]);
  }

  private clear() {
    this.success.set('');
    this.error.set('');
  }

  private show(profile: Profile) {
    this.profile.set(profile);
    this.form.reset({ username: profile.username, email: profile.email });
  }
}