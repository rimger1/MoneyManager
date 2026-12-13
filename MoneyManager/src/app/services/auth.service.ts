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

  get currentUser() {
    return this.user.value;
  }

  register(data: RegisterData) {
    return this.apiService.insert('auth/register', data);
  }

  login(data: LoginData) {
    return this.apiService.insert('auth/login', data);
  }

  isLoggedIn() {
    return this.decode() !== null;
  }

  saveToken(token: string, remember = false) {
    sessionStorage.setItem(this.tokenName, token);
    if (remember) localStorage.setItem(this.tokenName, token);
    else localStorage.removeItem(this.tokenName);
    this.user.next(this.decode());
  }

  updateUser(data: Partial<TokenUser>) {
    const user = this.user.value;
    if (user) this.user.next({ ...user, ...data });
  }

  logout() {
    sessionStorage.removeItem(this.tokenName);
    localStorage.removeItem(this.tokenName);
    this.user.next(null);
  }

  // a token középső részéből kiolvassa a felhasználót
  private decode(): TokenUser | null {
    const name = environment.tokenName;
    const token = sessionStorage.getItem(name) ?? localStorage.getItem(name);
    if (!token) return null;
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (data.exp * 1000 <= Date.now()) return null;
      sessionStorage.setItem(name, token);
      return data;
    } catch {
      return null;
    }
  }
}