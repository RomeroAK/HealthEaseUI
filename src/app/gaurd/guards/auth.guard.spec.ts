import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthGuard } from './auth.guard';
import { AuthService } from '../../services/authService/auth.service';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  const redirect = new UrlTree();
  const state = { url: '/doctor/doctor-dashboard' } as RouterStateSnapshot;
  const route = { pathFromRoot: [{ data: { role: 'doctor' } }] } as unknown as ActivatedRouteSnapshot;
  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['isLoggedIn', 'getUserType', 'logout']);
    router = jasmine.createSpyObj('Router', ['createUrlTree']);
    router.createUrlTree.and.returnValue(redirect);
    guard = new AuthGuard(auth, router);
  });
  it('redirects anonymous users to login', () => {
    auth.isLoggedIn.and.returnValue(false);
    expect(guard.canActivate(route, state)).toBe(redirect);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: state.url } });
  });
  it('allows the expected role', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.getUserType.and.returnValue('DOCTOR');
    expect(guard.canActivate(route, state)).toBeTrue();
  });
  it('redirects patients away from doctor child routes', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.getUserType.and.returnValue('PATIENT');
    expect(guard.canActivateChild(route, state)).toBe(redirect);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/patient/patient-dashboard']);
  });
});
