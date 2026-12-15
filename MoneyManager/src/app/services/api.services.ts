import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiServices {
  private server = environment.serverUrl;
  private tokenName = environment.tokenName;

  constructor(private http: HttpClient) {}

  tokenHeader(): Record<string, string> {
    const token = sessionStorage.getItem(this.tokenName);
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  selectAll(table: string, params?: HttpParams) {
    return this.check(this.http.get(`${this.server}/${table}`, { headers: this.tokenHeader(), params }));
  }

  select(table: string, id: number) {
    return this.check(this.http.get(`${this.server}/${table}/${id}`, { headers: this.tokenHeader() }));
  }

  insert(table: string, data: object) {
    return this.check(this.http.post(`${this.server}/${table}`, data, { headers: this.tokenHeader() }));
  }

  update(table: string, id: number, data: object) {
    return this.check(this.http.patch(`${this.server}/${table}/${id}`, data, { headers: this.tokenHeader() }));
  }

  replace(table: string, id: number, data: object) {
    return this.check(this.http.put(`${this.server}/${table}/${id}`, data, { headers: this.tokenHeader() }));
  }

  // tetszőleges útvonalra, pl. recurring/5/status
  patch(path: string, data: object) {
    return this.check(this.http.patch(`${this.server}/${path}`, data, { headers: this.tokenHeader() }));
  }

  put(table: string, data: object) {
    return this.check(this.http.put(`${this.server}/${table}`, data, { headers: this.tokenHeader() }));
  }

  delete(table: string, id: number) {
    return this.check(this.http.delete(`${this.server}/${table}/${id}`, { headers: this.tokenHeader() }));
  }

  // lejárt token esetén vissza a bejelentkezéshez
  private check(request: Observable<Object>) {
    return request.pipe(catchError((err: HttpErrorResponse) => {
      if (err.error?.error === 'invalid or expired token') {
        sessionStorage.removeItem(this.tokenName);
        location.href = '/login';
      }
      return throwError(() => err);
    }));
  }
}