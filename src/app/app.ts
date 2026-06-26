import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AsyncPipe } from '@angular/common';
import { NotificationComponent } from './notification-component';
import { FirebaseService } from './services/firebase.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, AsyncPipe, NotificationComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  isAuthenticated$: any;
  isLoggingOut = false;
  isAdmin = false;

  constructor(
    private firebaseService: FirebaseService,
    private router: Router
  ) {
    this.isAuthenticated$ = this.firebaseService.authState$;
    this.firebaseService.getCurrentUser().then((user) => {
      if (!user?.uid) {
        this.isAdmin = false;
        return;
      }

      this.firebaseService.ensureCurrentUserProfile().then((profile) => {
        this.isAdmin = profile?.rol === 'admin';
      });
    });
  }

  async logout() {
    if (this.isLoggingOut) return;

    this.isLoggingOut = true;

    try {
      await this.firebaseService.logout();
      await this.router.navigate(['/login']);
    } finally {
      this.isLoggingOut = false;
    }
  }
}
