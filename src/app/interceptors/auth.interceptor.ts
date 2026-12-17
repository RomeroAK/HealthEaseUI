import { Injectable, Injector } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap, filter } from 'rxjs/operators';
import { AuthService } from '../services/authService/auth.service';
import { environment } from '../../environments/environment';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private injector: Injector, private router: Router) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const base = new URL(environment.apiUrl, window.location.origin);
    const target = new URL(req.url, window.location.origin);
    const prefix = base.pathname.replace(/\/$/, '');
    if (target.origin !== base.origin || !target.pathname.startsWith(prefix + '/')
        || ['/auth/login', '/auth/register', '/auth/refresh'].some(p => target.pathname === prefix + p)) {
      return next.handle(req);
    }
    const auth = this.injector.get(AuthService);
    const token = auth.getToken();
    const session = auth.sessionId;
    const sameSession = () => auth.sessionId === session;
    const withToken = (value: string) => req.clone({ setHeaders: { Authorization: 'Bearer ' + value } });
    return next.handle(token ? withToken(token) : req).pipe(
      catchError(error => {
        if (!sameSession()) { return throwError(new Error('Authentication session changed')); }
        if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !token) { return throwError(error); }
        const current = auth.getToken();
        if (current && current !== token) { return next.handle(withToken(current)); }
        return auth.refreshAccessToken().pipe(
          catchError(refreshError => {
            if (sameSession()) {
              auth.logout();
              this.router.navigate(['/login']);
            }
            return throwError(refreshError);
          }),
          switchMap(newToken => sameSession() ? next.handle(withToken(newToken)) : throwError(new Error('Authentication session changed')))
        );
      }),
      filter(() => sameSession())
    );
  }
}
