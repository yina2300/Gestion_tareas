import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FirebaseService } from '../services/firebase.service';
import { NotificationService } from '../services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login {
  loginEmail = '';
  loginPassword = '';
  isLoading = false;

  constructor(
    private firebaseService: FirebaseService,
    private notificationService: NotificationService,
    private router: Router
  ) {}

  async iniciarSesion() {
    if (this.isLoading) return;

    this.isLoading = true;

    try {
      await this.firebaseService.login(this.loginEmail, this.loginPassword);
      this.notificationService.showSuccess('Bienvenido');
      await this.router.navigate(['/dashboard']);
    } catch (error: any) {
      this.notificationService.showError(error?.message || 'Error al iniciar sesion');
    } finally {
      this.isLoading = false;
    }
  }
}
