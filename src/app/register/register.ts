import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FirebaseService } from '../services/firebase.service';
import { NotificationService } from '../services/notification.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.html',
  styleUrls: ['./register.css']
})
export class Register {
  nombre = '';
  email = '';
  password = '';

  constructor(
    private firebaseService: FirebaseService,
    private notificationService: NotificationService,
    private router: Router
  ) {}

  async registrarse() {
    try {
      await this.firebaseService.registerUser(this.email, this.password, {
        nombre: this.nombre,
        rol: 'usuario'
      });

      try {
        await this.firebaseService.logout();
      } catch {
        // Ignoramos el cierre de sesión si el usuario ya no está autenticado.
      }

      this.notificationService.showSuccess('Usuario registrado correctamente. Inicia sesión.');
      this.nombre = '';
      this.email = '';
      this.password = '';
      await this.router.navigate(['/login']);
    } catch (error: any) {
      this.notificationService.showError(error?.message || 'Error al registrarse');
    }
  }
}
