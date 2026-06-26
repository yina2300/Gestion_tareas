export type TaskStatus = 'Pendiente' | 'En Progreso' | 'Completada';
export type TaskPriority = 'Alta' | 'Media' | 'Baja';
export type UserRole = 'admin' | 'usuario';

export interface Usuario {
  id: string;
  uid: string;
  email: string;
  nombre: string;
  rol: UserRole;
  created_at: string;
}

export interface Proyecto {
  id: string;
  nombre: string;
  descripcion: string;
  fecha_inicio: string;
  fecha_fin: string;
  created_at: string;
}

export interface Tarea {
  id: string;
  proyecto_id: string;
  usuario_id: string;
  titulo: string;
  descripcion: string;
  prioridad: TaskPriority;
  estado: TaskStatus;
  fecha_limite: string;
  created_at: string;
  updated_at?: string;
  proyecto?: Proyecto;
  usuario?: Usuario;
}

export interface NewTask {
  proyecto_id: string;
  usuario_id: string;
  titulo: string;
  descripcion: string;
  prioridad: TaskPriority;
  estado: TaskStatus;
  fecha_limite: string;
}

export interface NewProject {
  nombre: string;
  descripcion: string;
  fecha_inicio: string;
  fecha_fin: string;
}

export interface UserProfileData {
  nombre?: string;
  rol?: UserRole;
}
