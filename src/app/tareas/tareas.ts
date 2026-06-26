import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '../services/notification.service';
import { FirebaseService } from '../services/firebase.service';
import { TaskPriority, TaskStatus, Proyecto, Usuario, Tarea } from '../models';

@Component({
  selector: 'app-tareas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tareas.html',
  styleUrls: ['./tareas.css']
})
export class Tareas implements OnInit, OnDestroy {

  tareas: Tarea[] = [];
  todasTareas: Tarea[] = [];
  proyectos: Proyecto[] = [];
  usuarios: Usuario[] = [];

  titulo = '';
  descripcion = '';
  prioridad: TaskPriority = 'Media';
  estado: TaskStatus = 'Pendiente';
  fecha_limite = '';
  proyecto_id = '';
  usuario_id = '';
  editingId: string | null = null;

  filtroEstado = '';
  filtroPrioridad = '';
  filtroUsuario = '';
  filtroFecha = '';

  private stopProjectsListener?: () => void;
  private stopUsersListener?: () => void;
  private stopTasksListener?: () => void;
  private authUser: any = null;

  constructor(
    private notificationService: NotificationService,
    private firebaseService: FirebaseService
  ) {}

  async ngOnInit() {
    this.listenToProyectos();
    this.listenToUsuarios();
    this.listenToTareas();
    this.firebaseService.getCurrentUser().then((user) => {
      this.authUser = user;
      if (user?.uid && !this.usuario_id) {
        this.usuario_id = user.uid;
      }
    });
    await this.cargarDatosIniciales();
  }

  ngOnDestroy() {
    this.stopProjectsListener?.();
    this.stopUsersListener?.();
    this.stopTasksListener?.();
  }

  private async cargarDatosIniciales() {
    try {
      const [proyectos, usuarios, tareas] = await Promise.all([
        this.firebaseService.getProjects(),
        this.firebaseService.getUsers(),
        this.firebaseService.getTasks()
      ]);

      this.proyectos = proyectos || [];
      this.usuarios = usuarios || [];
      this.todasTareas = tareas || [];
      this.aplicarFiltros();
    } catch (error) {
      console.error('Error cargando datos iniciales de tareas', error);
    }
  }

  private listenToProyectos() {
    this.stopProjectsListener?.();
    this.stopProjectsListener = this.firebaseService.listenToProjects((data) => {
      this.proyectos = data || [];
    });
  }

  private listenToUsuarios() {
    this.stopUsersListener?.();
    this.stopUsersListener = this.firebaseService.listenToUsers((data) => {
      this.usuarios = (data || []).sort((a: any, b: any) => (a.nombre || '').localeCompare(b.nombre || ''));
    });
  }

  private listenToTareas() {
    this.stopTasksListener?.();
    this.stopTasksListener = this.firebaseService.listenToTasks((data) => {
      this.todasTareas = data || [];
      this.aplicarFiltros();
    });
  }

  async guardarTarea() {
    if (this.editingId) {
      await this.actualizarTarea();
      return;
    }
    try {
      const assignedUserId = this.usuario_id || this.authUser?.uid || '';
      await this.firebaseService.addTask({
        proyecto_id: this.proyecto_id,
        usuario_id: assignedUserId,
        titulo: this.titulo,
        descripcion: this.descripcion,
        prioridad: this.prioridad,
        estado: this.estado,
        fecha_limite: this.fecha_limite
      });

      this.resetFormulario();
      this.notificationService.showSuccess('Tarea creada correctamente');
    } catch (e) {
      console.error('Error guardando tarea en Firestore', e);
    }
  }

  async editarTarea(tarea: any) {
    this.editingId = tarea.id;
    this.proyecto_id = tarea.proyecto_id || '';
    this.usuario_id = tarea.usuario_id || '';
    this.titulo = tarea.titulo || '';
    this.descripcion = tarea.descripcion || '';
    this.prioridad = tarea.prioridad || 'Media';
    this.estado = tarea.estado || 'Pendiente';
    this.fecha_limite = tarea.fecha_limite || '';
  }

  async actualizarTarea() {
    if (!this.editingId) return;
    try {
      const assignedUserId = this.usuario_id || this.authUser?.uid || '';
      await this.firebaseService.updateTask(this.editingId, {
        proyecto_id: this.proyecto_id,
        usuario_id: assignedUserId,
        titulo: this.titulo,
        descripcion: this.descripcion,
        prioridad: this.prioridad,
        estado: this.estado,
        fecha_limite: this.fecha_limite
      });

      this.resetFormulario();
      this.editingId = null;
      this.notificationService.showSuccess('Tarea actualizada');
    } catch (e) {
      console.error('Error actualizando tarea en Firestore', e);
    }
  }

  cancelarEdicion() {
    this.resetFormulario();
    this.editingId = null;
  }

  private resetFormulario() {
    this.proyecto_id = '';
    this.usuario_id = '';
    this.titulo = '';
    this.descripcion = '';
    this.prioridad = 'Media';
    this.estado = 'Pendiente';
    this.fecha_limite = '';
  }

  async eliminarTarea(id: string) {
    try {
      await this.firebaseService.deleteTask(id);
    } catch (e) {
      console.error('Error eliminando tarea en Firestore', e);
    }
  }

  filtrarEstado() {
    this.aplicarFiltros();
  }

  filtrarPrioridad() {
    this.aplicarFiltros();
  }

  filtrarUsuario() {
    this.aplicarFiltros();
  }

  filtrarFecha() {
    this.aplicarFiltros();
  }

  aplicarFiltros() {
    this.tareas = (this.todasTareas || []).filter((t: any) => {
      const matchesEstado = this.filtroEstado ? t.estado === this.filtroEstado : true;
      const matchesPrioridad = this.filtroPrioridad ? t.prioridad === this.filtroPrioridad : true;
      const matchesUsuario = this.filtroUsuario ? t.usuario_id === this.filtroUsuario : true;
      const matchesFecha = this.filtroFecha ? t.fecha_limite === this.filtroFecha : true;
      return matchesEstado && matchesPrioridad && matchesUsuario && matchesFecha;
    });
  }
}
