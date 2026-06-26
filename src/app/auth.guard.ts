import { inject, Injectable } from '@angular/core';
import { CanActivate, CanActivateFn, Router } from '@angular/router';
import { FirebaseService } from './services/firebase.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(private firebaseService: FirebaseService, private router: Router) {}

  async canActivate(): Promise<boolean> {
    const authState = await this.firebaseService.getCurrentUser();

    if (authState?.uid) {
      return true;
    }

    this.router.navigate(['/login']);
    return false;
  }
}

export const authGuard: CanActivateFn = async () => {
  const firebaseService = inject(FirebaseService);
  const router = inject(Router);
  const authState = await firebaseService.getCurrentUser();

  return authState?.uid ? true : router.createUrlTree(['/login']);
};

export const publicOnlyGuard: CanActivateFn = async () => {
  const firebaseService = inject(FirebaseService);
  const router = inject(Router);
  const authState = await firebaseService.getCurrentUser();

  return authState?.uid ? router.createUrlTree(['/dashboard']) : true;
};
