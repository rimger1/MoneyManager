import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// védett oldalak: csak bejelentkezve
export const authGuard: CanActivateFn = () =>
  inject(AuthService).isLoggedIn() || inject(Router).parseUrl('/login');

// bejelentkezés és regisztráció: csak kijelentkezve
export const guestGuard: CanActivateFn = () =>
  !inject(AuthService).isLoggedIn() || inject(Router).parseUrl('/dashboard');

export const logoutGuard: CanActivateFn = () => {
  inject(AuthService).logout();
  return inject(Router).parseUrl('/login');
};