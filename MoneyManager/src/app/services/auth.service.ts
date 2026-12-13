import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginData, RegisterData, TokenUser } from '../interfaces/user';
import { ApiServices } from './api.services';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private tokenName = environment.tokenName;
  private user = new BehaviorSubject<TokenUser | null>(this.decode());
  user$ = this.user.asObservable();

  constructor(private apiService: ApiServices) {}

  get token() {
    return sessionStorage.getItem(this.tokenName);
  }

  register(data: RegisterData) {
    return this.apiService.insert('auth/register', data);
  }

  login(data: LoginData) {
    return this.apiService.insert('auth/login', data);
  }

  saveToken(token: string) {
    sessionStorage.setItem(this.tokenName, token);
    this.user.next(this.decode());
  }

  logout() {
    sessionStorage.removeItem(this.tokenName);
    this.user.next(null);
  }

  isLoggedIn() {
    return this.decode() !== null;
  }

  // a token középső részéből kiolvassa a felhasználót
  private decode(): TokenUser | null {
    const token = sessionStorage.getItem(environment.tokenName);
    if (!token) return null;
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      return data.exp * 1000 > Date.now() ? data : null;
    } catch {
      return null;
    }
  }
}