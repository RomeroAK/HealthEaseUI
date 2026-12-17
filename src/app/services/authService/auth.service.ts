import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map, finalize, shareReplay } from 'rxjs/operators';
import { User } from '../../model/user-main.model';
import { LoginRequest } from '../../model/login.request';
import { AuthResponse } from '../../model/auth.response';
import { RegisterRequest } from '../../model/register.request';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = environment.apiUrl + '/auth';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  private refreshRequest: Observable<string> | null = null;
  private refreshToken: string | null = null;
  private sessionVersion = 0;

  constructor(private http: HttpClient) {
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    try {
      const saved = sessionStorage.getItem('currentUser');
      if (saved && this.isTokenUsable(this.getToken())) {
        this.currentUserSubject.next(JSON.parse(saved));
      } else { this.logout(); }
    } catch { this.logout(); }
  }

  get sessionId(): number { return this.sessionVersion; }
  get currentUserValue(): User | null { return this.currentUserSubject.value; }
  get currentUserIdValue(): number | undefined { return this.currentUserValue?.id; }

  login(data: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(this.apiUrl + '/login', data).pipe(map(response => {
      if (response.success && response.user && response.token) {
        this.sessionVersion++;
        this.refreshRequest = null;
        sessionStorage.setItem('currentUser', JSON.stringify(response.user));
        sessionStorage.setItem('token', response.token);
        this.refreshToken = response.refreshToken || null;
        this.currentUserSubject.next(response.user);
      }
      return response;
    }));
  }

  register(data: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(this.apiUrl + '/register', data);
  }

  refreshAccessToken(): Observable<string> {
    if (this.refreshRequest) { return this.refreshRequest; }
    if (!this.isTokenUsable(this.refreshToken)) { return throwError(new Error('Session expired')); }
    const version = this.sessionVersion;
    const headers = new HttpHeaders({ Authorization: 'Bearer ' + this.refreshToken });
    this.refreshRequest = this.http.post<AuthResponse>(this.apiUrl + '/refresh', {}, { headers }).pipe(
      map(response => {
        if (version !== this.sessionVersion || !response.success || !response.token) {
          throw new Error('Session expired');
        }
        sessionStorage.setItem('token', response.token);
        return response.token;
      }),
      finalize(() => { if (version === this.sessionVersion) { this.refreshRequest = null; } }),
      shareReplay(1)
    );
    return this.refreshRequest;
  }

  logout(): void {
    this.sessionVersion++;
    this.refreshRequest = null;
    this.refreshToken = null;
    sessionStorage.removeItem('currentUser');
    sessionStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    this.currentUserSubject.next(null);
  }

  private isTokenUsable(token: string | null): boolean {
    if (!token) { return false; }
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const claims = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
      return typeof claims.exp === 'number' && claims.exp * 1000 > Date.now();
    } catch { return false; }
  }

  isLoggedIn(): boolean {
    return !!this.currentUserValue && (this.isTokenUsable(this.getToken()) || this.isTokenUsable(this.refreshToken));
  }
  getToken(): string | null { return sessionStorage.getItem('token'); }
  getUserType(): string | null { return this.currentUserValue?.role || null; }
  hasCompletedProfile(): boolean { return this.currentUserValue?.profileCompleted || false; }
}
