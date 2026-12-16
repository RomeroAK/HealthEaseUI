import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, CanActivateChild, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from '../../services/authService/auth.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate, CanActivateChild {
  constructor(private authService: AuthService, private router: Router) {}
  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    if (!this.authService.isLoggedIn()) {
      this.authService.logout();
      return this.router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    const expected = route.pathFromRoot.map(r => r.data.role).filter(Boolean)[0];
    const actual = this.authService.getUserType()?.toLowerCase();
    if (expected && actual !== expected.toLowerCase()) {
      if (actual === 'patient') { return this.router.createUrlTree(['/patient/patient-dashboard']); }
      if (actual === 'doctor') { return this.router.createUrlTree(['/doctor/doctor-dashboard']); }
      return this.router.createUrlTree(['/login']);
    }
    return true;
  }
  canActivateChild(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.canActivate(route, state);
  }
}
