import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService } from '../services/notification.service';
import { FirebaseService } from '../services/firebase.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './usuarios.html',
  styleUrls: ['./usuarios.css']
})
export class Usuarios implements OnInit, OnDestroy {

  usuarios: any[] = [];
  email: string = '';
  password: string = '';
  selectedUser: any = null;
  tareasUsuario: any[] = [];
  private todasTareas: any[] = [];
  private stopUsersListener?: () => void;
  private stopTasksListener?: () => void;
  private authUser: any = null;
  private isAdmin = false;

  constructor(
    private notificationService: NotificationService,
    private firebaseService: FirebaseService
  ) {}

  async ngOnInit() {
    this.listenToUsuarios();
    this.listenToTareas();
    await this.cargarPerfilSesion();
  }

  ngOnDestroy() {
    this.stopUsersListener?.();
    this.stopTasksListener?.();
  }

  private async cargarPerfilSesion() {
    try {
      const authUser = await this.firebaseService.getCurrentUser();
      if (!authUser?.uid) {
        this.authUser = null;
        this.isAdmin = false;
        return;
      }

      this.authUser = authUser;
      const perfil = await this.firebaseService.getCurrentUserProfile();
      this.isAdmin = perfil?.rol === 'admin';
      if (!this.isAdmin) {
        this.usuarios = [];
      }
    } catch (error) {
      console.error('Error cargando perfil de sesión para usuarios', error);
    }
  }

  private listenToUsuarios() {
    this.stopUsersListener?.();
    this.stopUsersListener = this.firebaseService.listenToUsers((data) => {
      const users = (data || []).sort((a: any, b: any) => (a.nombre || '').localeCompare(b.nombre || ''));
      this.usuarios = this.isAdmin ? users : [];
    });
  }

  private listenToTareas() {
    this.stopTasksListener?.();
    this.stopTasksListener = this.firebaseService.listenToTasks((data) => {
      this.todasTareas = data || [];
      this.actualizarTareasUsuario();
    });
  }

  private actualizarTareasUsuario() {
    if (!this.selectedUser) {
      this.tareasUsuario = [];
      return;
    }

    this.tareasUsuario = this.todasTareas.filter((t: any) => t.usuario_id === this.selectedUser.id);
  }

  async verTareasUsuario(usuario: any) {
    this.selectedUser = usuario;
    this.actualizarTareasUsuario();
  }

  async registrarse() {
    try {
      // create user with Firebase Authentication and store profile in usuarios
      await this.firebaseService.registerUser(this.email, this.password, { nombre: '' });

      this.email = '';
      this.password = '';
      this.notificationService.showSuccess('Usuario registrado correctamente');
    } catch (e) {
      console.error('Error registrando usuario en Firebase Auth / Firestore', e);
      this.notificationService.showError('Error registrando usuario');
    }
  }
}
