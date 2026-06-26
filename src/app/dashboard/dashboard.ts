import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FirebaseService } from '../services/firebase.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit, OnDestroy {

  totalProyectos = 0;
  totalTareas = 0;

  pendientes = 0;
  progreso = 0;
  completadas = 0;

  isAdmin = false;
  userName = 'Usuario';
  tareasUsuario: any[] = [];
  isLoading = true;
  errorMessage: string | null = null;
  private tareasActuales: any[] = [];
  private authUser: any = null;
  private currentProfile: any = null;
  private destroy$ = new Subject<void>();
  private stopProjectsListener?: () => void;
  private stopTasksListener?: () => void;
  private stopProfileListener?: () => void;

  constructor(
    private firebaseService: FirebaseService
  ) {}

  async ngOnInit() {
    this.subscribeToServiceState();
    await this.cargarDashboard();
    this.listenToDashboard();
  }

  private subscribeToServiceState() {
    this.firebaseService.authState$.
      pipe(takeUntil(this.destroy$)).
      subscribe((authUser) => {
        if (!authUser?.uid) {
          this.resetDashboardState();
          return;
        }

        this.authUser = authUser;
        this.userName = this.currentProfile?.nombre || authUser.email?.split('@')[0] || 'Usuario';
        this.actualizarResumen();
      });

    this.firebaseService.proyectos$.
      pipe(takeUntil(this.destroy$)).
      subscribe((proyectos) => {
        this.totalProyectos = proyectos?.length || 0;
        this.actualizarResumen();
      });

    this.firebaseService.tareas$.
      pipe(takeUntil(this.destroy$)).
      subscribe((tareas) => {
        this.tareasActuales = tareas || [];
        this.actualizarResumen();
      });

    this.firebaseService.currentUserProfile$.
      pipe(takeUntil(this.destroy$)).
      subscribe((perfil) => {
        this.currentProfile = perfil;
        this.isAdmin = perfil?.rol === 'admin';
        this.userName = perfil?.nombre || this.authUser?.email?.split('@')[0] || 'Usuario';
        this.actualizarResumen();
      });
  }

  private async refrescarDashboard() {
    await this.cargarDashboard(true);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.stopProjectsListener?.();
    this.stopTasksListener?.();
    this.stopProfileListener?.();
  }

  private normalizeStatus(value: unknown): string {
    if (typeof value !== 'string') {
      return '';
    }

    const normalized = value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    if (['pendiente', 'pending', 'por hacer', 'por-hacer', 'porhacer'].includes(normalized)) {
      return 'Pendiente';
    }

    if (['en progreso', 'enprogreso', 'en-progreso', 'in progress', 'in-progress', 'progress', 'progreso', 'en proceso', 'en-proceso'].includes(normalized)) {
      return 'En Progreso';
    }

    if (['completada', 'completado', 'completed', 'complete', 'done', 'finalizada', 'finalizado'].includes(normalized)) {
      return 'Completada';
    }

    return value.trim();
  }

  private async cargarDashboard(forceRefresh = false) {
    this.isLoading = true;
    this.errorMessage = null;

    try {
      const authUser = await this.firebaseService.getCurrentUser();
      if (!authUser?.uid) {
        this.resetDashboardState();
        this.isLoading = false;
        return;
      }

      this.authUser = authUser;
      const [perfilResult, proyectosResult, tareasResult] = await Promise.allSettled([
        this.firebaseService.getCurrentUserProfile(),
        this.firebaseService.getProjects(forceRefresh || true),
        this.firebaseService.getTasks(forceRefresh || true)
      ]);

      if (perfilResult.status === 'fulfilled') {
        this.currentProfile = perfilResult.value;
        this.isAdmin = perfilResult.value?.rol === 'admin';
        this.userName = perfilResult.value?.nombre || authUser.email?.split('@')[0] || 'Usuario';
      } else {
        console.error('Error cargando perfil del usuario', perfilResult.reason);
        this.errorMessage = 'No se pudo cargar el perfil del usuario.';
      }

      if (proyectosResult.status === 'fulfilled') {
        this.totalProyectos = proyectosResult.value?.length || 0;
      } else {
        console.error('Error cargando proyectos', proyectosResult.reason);
        this.errorMessage = this.errorMessage || 'No se pudieron cargar los proyectos.';
      }

      if (tareasResult.status === 'fulfilled') {
        this.tareasActuales = tareasResult.value || [];
      } else {
        console.error('Error cargando tareas', tareasResult.reason);
        this.errorMessage = this.errorMessage || 'No se pudieron cargar las tareas.';
      }

      this.actualizarResumen();
    } catch (error) {
      console.error('Error cargando dashboard', error);
      this.errorMessage = 'No se pudo cargar el resumen del dashboard.';
    } finally {
      this.isLoading = false;
    }
  }

  private listenToDashboard() {
    this.stopProjectsListener?.();
    this.stopTasksListener?.();
    this.stopProfileListener?.();

    this.stopProjectsListener = this.firebaseService.listenToProjects((proyectos) => {
      this.totalProyectos = proyectos?.length || 0;
      this.actualizarResumen();
    });

    this.stopTasksListener = this.firebaseService.listenToTasks((tareas) => {
      this.tareasActuales = tareas || [];
      this.actualizarResumen();
    });

    this.firebaseService.getCurrentUser().then((authUser) => {
      this.authUser = authUser;
      if (!authUser?.uid) {
        return;
      }

      this.stopProfileListener = this.firebaseService.listenToCurrentUserProfile(authUser.uid, (perfil) => {
        this.currentProfile = perfil;
        this.isAdmin = perfil?.rol === 'admin';
        this.userName = perfil?.nombre || authUser.email?.split('@')[0] || 'Usuario';
        this.actualizarResumen();
      });
    });

    this.refrescarDashboard();
  }

  private resetDashboardState() {
    this.authUser = null;
    this.currentProfile = null;
    this.isAdmin = false;
    this.userName = 'Usuario';
    this.totalProyectos = 0;
    this.tareasActuales = [];
    this.errorMessage = null;
    this.actualizarResumen();
  }

  private actualizarResumen() {
    if (!this.authUser?.uid && !this.currentProfile?.id) {
      this.totalTareas = 0;
      this.pendientes = 0;
      this.progreso = 0;
      this.completadas = 0;
      this.tareasUsuario = [];
      return;
    }

    const tareasNormalizadas = (this.tareasActuales || []).map((t: any) => ({
      ...t,
      estado: this.normalizeStatus(t.estado ?? t.status ?? t.state)
    }));

    if (this.isAdmin) {
      this.totalTareas = tareasNormalizadas.length;
      this.pendientes = tareasNormalizadas.filter((t: any) => t.estado === 'Pendiente').length;
      this.progreso = tareasNormalizadas.filter((t: any) => t.estado === 'En Progreso').length;
      this.completadas = tareasNormalizadas.filter((t: any) => t.estado === 'Completada').length;
      this.tareasUsuario = [];
      return;
    }

    const currentUserIds = [this.authUser?.uid, this.currentProfile?.uid, this.currentProfile?.id]
      .filter((value): value is string => Boolean(value));

    const tareasUsuario = tareasNormalizadas.filter((t: any) => {
      const taskOwnerIds = [
        t.usuario_id,
        t.user_id,
        t.assigned_to,
        t.assignedUserId,
        t.usuario?.id,
        t.usuario?.uid,
        t.usuario?.user_id,
        t.user?.id,
        t.user?.uid,
        t.usuario_id || t.user_id || t.assigned_to
      ].filter((value): value is string => Boolean(value));

      return currentUserIds.some((id) => taskOwnerIds.includes(id));
    });
    this.tareasUsuario = tareasUsuario.slice(0, 5);
    this.totalTareas = tareasUsuario.length;
    this.pendientes = tareasUsuario.filter((t: any) => t.estado === 'Pendiente').length;
    this.progreso = tareasUsuario.filter((t: any) => t.estado === 'En Progreso').length;
    this.completadas = tareasUsuario.filter((t: any) => t.estado === 'Completada').length;
  }
}

