import { Injector } from '@angular/core';
import { HttpRequest, HttpHandler, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { AuthInterceptor } from './auth.interceptor';
import { AuthService } from '../services/authService/auth.service';
import { environment } from '../../environments/environment';

describe('AuthInterceptor', () => {
  let interceptor: AuthInterceptor;
  let auth: jasmine.SpyObj<AuthService>;
  let handler: jasmine.SpyObj<HttpHandler>;
  let session: number;
  let router: jasmine.SpyObj<Router>;
  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['getToken', 'refreshAccessToken', 'logout']);
    auth.getToken.and.returnValue('access');
    session = 1;
    Object.defineProperty(auth, 'sessionId', { get: () => session });
    router = jasmine.createSpyObj('Router', ['navigate']);
    handler = jasmine.createSpyObj('HttpHandler', ['handle']);
    handler.handle.and.returnValue(of(new HttpResponse({ status: 200 })));
    interceptor = new AuthInterceptor({ get: () => auth } as unknown as Injector, router);
  });
  it('attaches access token to HealthEase API requests', () => {
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/patients/101'), handler).subscribe();
    expect(handler.handle.calls.mostRecent().args[0].headers.get('Authorization')).toBe('Bearer access');
  });
  it('does not send credentials to external origins', () => {
    interceptor.intercept(new HttpRequest('GET', 'https://example.org/api/patients'), handler).subscribe();
    expect(handler.handle.calls.mostRecent().args[0].headers.has('Authorization')).toBeFalse();
  });
  it('leaves login requests unchanged', () => {
    interceptor.intercept(new HttpRequest('POST', environment.apiUrl + '/auth/login', {}), handler).subscribe();
    expect(handler.handle.calls.mostRecent().args[0].headers.has('Authorization')).toBeFalse();
  });
  it('renews and retries once after a 401', () => {
    handler.handle.and.returnValues(throwError(new HttpErrorResponse({ status: 401 })), of(new HttpResponse({ status: 200 })));
    auth.refreshAccessToken.and.returnValue(of('renewed'));
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/patients/101'), handler).subscribe();
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(handler.handle).toHaveBeenCalledTimes(2);
    expect(handler.handle.calls.mostRecent().args[0].headers.get('Authorization')).toBe('Bearer renewed');
  });
  it('does not refresh on forbidden responses', () => {
    handler.handle.and.returnValue(throwError(new HttpErrorResponse({ status: 403 })));
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/patients/101'), handler).subscribe({ error: () => {} });
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
  });
  it('does not retry a previous session request using new credentials', () => {
    const response = new Subject<any>();
    handler.handle.and.returnValue(response);
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/patients/101'), handler).subscribe({ error: () => {} });
    session++;
    auth.getToken.and.returnValue('new-user-token');
    response.error(new HttpErrorResponse({ status: 401 }));
    expect(handler.handle).toHaveBeenCalledTimes(1);
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    expect(auth.logout).not.toHaveBeenCalled();
  });
  it('drops successful responses from a previous session', () => {
    const response = new Subject<any>();
    const received = jasmine.createSpy('received');
    handler.handle.and.returnValue(response);
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/patients/101'), handler).subscribe(received);
    session++;
    response.next(new HttpResponse({ status: 200 }));
    response.complete();
    expect(received).not.toHaveBeenCalled();
  });
});
