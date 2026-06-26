import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '../services/notification.service';
import { FirebaseService } from '../services/firebase.service';

@Component({
  selector: 'app-proyectos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './proyectos.html',
  styleUrls: ['./proyectos.css']
})
export class Proyectos implements OnInit, OnDestroy {

  proyectos: any[] = [];

  nombre = '';
  descripcion = '';
  fecha_inicio = '';
  fecha_fin = '';
  editingId: string | null = null;
  private stopProjectsListener?: () => void;

  constructor(
    private notificationService: NotificationService,
    private firebaseService: FirebaseService
  ) {}

  async ngOnInit() {
    this.listenToProjects();
    await this.cargarProyectosIniciales();
  }

  ngOnDestroy() {
    this.stopProjectsListener?.();
  }

  private async cargarProyectosIniciales() {
    try {
      const data = await this.firebaseService.getProjects();
      this.proyectos = (data || []).sort((a: any, b: any) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tb - ta;
      });
    } catch (error) {
      console.error('Error cargando proyectos iniciales', error);
    }
  }

  private listenToProjects() {
    this.stopProjectsListener?.();
    this.stopProjectsListener = this.firebaseService.listenToProjects((data) => {
      this.proyectos = (data || []).sort((a: any, b: any) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tb - ta;
      });
    });
  }

  async guardarProyecto() {
    if (this.editingId) {
      await this.actualizarProyecto();
      return;
    }
    try {
      await this.firebaseService.addProject({
        nombre: this.nombre,
        descripcion: this.descripcion,
        fecha_inicio: this.fecha_inicio,
        fecha_fin: this.fecha_fin
      });

      this.resetFormulario();
      this.notificationService.showSuccess('Proyecto creado');
    } catch (e) {
      console.error('Error guardando proyecto en Firestore', e);
    }
  }

  async editarProyecto(proyecto: any) {
    this.editingId = proyecto.id;
    this.nombre = proyecto.nombre || '';
    this.descripcion = proyecto.descripcion || '';
    this.fecha_inicio = proyecto.fecha_inicio || '';
    this.fecha_fin = proyecto.fecha_fin || '';
  }

  async actualizarProyecto() {
    if (!this.editingId) return;
    try {
      await this.firebaseService.updateProject(this.editingId, {
        nombre: this.nombre,
        descripcion: this.descripcion,
        fecha_inicio: this.fecha_inicio,
        fecha_fin: this.fecha_fin
      });

      this.resetFormulario();
      this.editingId = null;
      this.notificationService.showSuccess('Proyecto actualizado');
    } catch (e) {
      console.error('Error actualizando proyecto en Firestore', e);
    }
  }

  cancelarEdicion() {
    this.resetFormulario();
    this.editingId = null;
  }

  private resetFormulario() {
    this.nombre = '';
    this.descripcion = '';
    this.fecha_inicio = '';
    this.fecha_fin = '';
  }

  async eliminarProyecto(id: string) {
    try {
      await this.firebaseService.deleteProject(id);
    } catch (e) {
      console.error('Error eliminando proyecto en Firestore', e);
    }
  }
}
