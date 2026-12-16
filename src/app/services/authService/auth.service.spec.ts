import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { LoginRequest } from '../../model/login.request';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/auth';
  const token = (seconds: number) => 'header.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds })) + '.signature';
  beforeEach(() => {
    sessionStorage.removeItem('currentUser');
    sessionStorage.removeItem('token');
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); service.logout(); });
  function login(access: string, refresh: string) {
    service.login({} as LoginRequest).subscribe();
    http.expectOne(base + '/login').flush({ success: true, user: { id: 101, role: 'PATIENT' }, token: access, refreshToken: refresh });
  }
  it('starts unauthenticated', () => expect(service.isLoggedIn()).toBeFalse());
  it('stores the access token and user after login', () => {
    const access = token(60);
    login(access, token(120));
    expect(service.getToken()).toBe(access);
    expect(service.currentUserIdValue).toBe(101);
    expect(service.isLoggedIn()).toBeTrue();
  });
  it('clears credentials on logout', () => {
    login(token(60), token(120));
    service.logout();
    expect(service.getToken()).toBeNull();
    expect(service.currentUserValue).toBeNull();
    expect(service.isLoggedIn()).toBeFalse();
  });
  it('rejects an expired session', () => {
    login(token(-60), token(-60));
    expect(service.isLoggedIn()).toBeFalse();
  });
  it('renews access using the refresh credential', () => {
    const refresh = token(120);
    const renewed = token(90);
    login(token(-60), refresh);
    service.refreshAccessToken().subscribe(value => expect(value).toBe(renewed));
    const request = http.expectOne(base + '/refresh');
    expect(request.request.headers.get('Authorization')).toBe('Bearer ' + refresh);
    request.flush({ success: true, token: renewed });
    expect(service.getToken()).toBe(renewed);
  });
});
