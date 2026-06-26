import { Injectable, NgZone } from '@angular/core';
import { firebaseApp } from '../../environments/environment';
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  DocumentData,
  QueryDocumentSnapshot,
  onSnapshot
} from 'firebase/firestore';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  UserCredential
} from 'firebase/auth';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { filter, take } from 'rxjs/operators';
import {
  NewProject,
  NewTask,
  Proyecto,
  Tarea,
  TaskStatus,
  Usuario,
  UserProfileData
} from '../models';

const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

export interface AuthUser {
  uid: string;
  email: string | null;
}

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  public authState$ = new BehaviorSubject<AuthUser | null | undefined>(undefined);
  private proyectosSubject = new BehaviorSubject<Proyecto[]>([]);
  private tareasSubject = new BehaviorSubject<Tarea[]>([]);
  private usuariosSubject = new BehaviorSubject<Usuario[]>([]);
  private currentUserProfileSubject = new BehaviorSubject<Usuario | null>(null);
  public proyectos$ = this.proyectosSubject.asObservable();
  public tareas$ = this.tareasSubject.asObservable();
  public usuarios$ = this.usuariosSubject.asObservable();
  public currentUserProfile$ = this.currentUserProfileSubject.asObservable();

  private projectsListeners = new Set<(projects: Proyecto[]) => void>();
  private tasksListeners = new Set<(tasks: Tarea[]) => void>();
  private usersListeners = new Set<(users: Usuario[]) => void>();
  private profileListeners = new Set<(profile: Usuario | null) => void>();
  private projectsListenerUnsub?: () => void;
  private tasksListenerUnsub?: () => void;
  private usersListenerUnsub?: () => void;
  private profileListenerUnsub?: () => void;
  private activeProfileUid: string | null = null;

  constructor(private ngZone: NgZone) {
    this.initializeAuthState();
  }

  private initializeAuthState(): void {
    const syncAuthState = (user: any) => {
      const nextAuthState = user ? { uid: user.uid, email: user.email } : null;

      if (this.authState$.value !== nextAuthState) {
        this.authState$.next(nextAuthState);
      }

      if (user?.uid) {
        void this.refreshAllFromFirestore();
        this.ensureProjectsListener();
        this.ensureTasksListener();
        this.ensureUsersListener();
      } else {
        this.clearDataState();
      }
    };

    onAuthStateChanged(auth, user => {
      this.ngZone.run(() => {
        syncAuthState(user);
      });
    });
  }

  // Auth
  getCurrentUser(): Promise<AuthUser | null> {
    const authState = this.authState$.value;

    if (authState !== undefined) {
      return Promise.resolve(authState);
    }

    return firstValueFrom(
      this.authState$.pipe(
        filter((state): state is AuthUser | null => state !== undefined),
        take(1)
      )
    );
  }

  async registerUser(email: string, password: string, extra: UserProfileData = {}) {
    const userCred: UserCredential = await createUserWithEmailAndPassword(auth, email, password);
    const uid = userCred.user.uid;

    const profile: Usuario = {
      id: uid,
      uid,
      email,
      nombre: extra.nombre || '',
      rol: extra.rol || 'usuario',
      created_at: new Date().toISOString()
    };

    await setDoc(doc(db, 'usuarios', uid), profile);
    return userCred;
  }

  async login(email: string, password: string) {
    return await signInWithEmailAndPassword(auth, email, password);
  }

  async logout() {
    return await signOut(auth);
  }

  // Helpers
  private mapDoc<T>(doc: QueryDocumentSnapshot<DocumentData>): T & { id: string } {
    return { id: doc.id, ...doc.data() } as T & { id: string };
  }

  private normalizeTaskStatus(value: unknown): TaskStatus {
    if (typeof value !== 'string') {
      return 'Pendiente';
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

    return value.trim() as TaskStatus;
  }

  private getStringValue(data: Record<string, any>, keys: string[]): string {
    for (const key of keys) {
      const value = data?.[key];
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    return '';
  }

  private async getProjectsRaw(): Promise<Proyecto[]> {
    const authUser = await this.getCurrentUser();
    if (!authUser?.uid) {
      return [];
    }

    const snap = await getDocs(collection(db, 'proyectos'));
    return snap.docs.map(d => {
      const data = d.data() as any;
      return {
        id: d.id,
        nombre: data.nombre || '',
        descripcion: data.descripcion || '',
        fecha_inicio: data.fecha_inicio || '',
        fecha_fin: data.fecha_fin || '',
        created_at: data.created_at || new Date().toISOString()
      };
    });
  }

  private async getTasksRaw(): Promise<Tarea[]> {
    const authUser = await this.getCurrentUser();
    if (!authUser?.uid) {
      return [];
    }

    const snap = await getDocs(collection(db, 'tareas'));
    return snap.docs.map(d => {
      const data = d.data() as any;
      return {
        id: d.id,
        proyecto_id: this.getStringValue(data, ['proyecto_id', 'project_id', 'proyecto', 'project']),
        usuario_id: this.getStringValue(data, ['usuario_id', 'user_id', 'assigned_to', 'assignedUserId', 'userId', 'usuario', 'uid']),
        titulo: data.titulo || '',
        descripcion: data.descripcion || '',
        prioridad: data.prioridad || 'Media',
        estado: this.normalizeTaskStatus(data.estado ?? data.status ?? data.state),
        fecha_limite: data.fecha_limite || '',
        created_at: data.created_at || new Date().toISOString(),
        updated_at: data.updated_at || data.created_at || new Date().toISOString()
      } as Tarea;
    });
  }

  private async getUsersRaw(): Promise<Usuario[]> {
    const authUser = await this.getCurrentUser();
    if (!authUser?.uid) {
      return [];
    }

    const snap = await getDocs(collection(db, 'usuarios'));
    return snap.docs.map(d => {
      const data = d.data() as any;
      return {
        id: d.id,
        uid: data.uid || d.id,
        email: data.email || data.correo || '',
        nombre: data.nombre || '',
        rol: data.rol || 'usuario',
        created_at: data.created_at || new Date().toISOString()
      };
    });
  }

  private clearDataState(): void {
    this.stopProjectsListener();
    this.stopTasksListener();
    this.stopUsersListener();
    this.stopProfileListener();
    this.proyectosSubject.next([]);
    this.tareasSubject.next([]);
    this.usuariosSubject.next([]);
    this.currentUserProfileSubject.next(null);
  }

  private async refreshAllFromFirestore(): Promise<void> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      this.clearDataState();
      return;
    }

    await Promise.all([
      this.getProjects(true),
      this.getTasks(true),
      this.getUsers(true)
    ]);
  }

  async addTask(data: NewTask) {
    const created = await addDoc(collection(db, 'tareas'), {
      ...data,
      proyecto_id: data.proyecto_id,
      project_id: data.proyecto_id,
      usuario_id: data.usuario_id,
      user_id: data.usuario_id,
      assigned_to: data.usuario_id,
      estado: this.normalizeTaskStatus(data.estado),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    await this.refreshTasksFromFirestore();
    return created;
  }

  async getTasks(forceRefresh = false): Promise<Tarea[]> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      this.tareasSubject.next([]);
      return [];
    }

    const tasks = await this.getTasksRaw();
    const populatedTasks = await this.populateTaskRelations(tasks);
    this.tareasSubject.next(populatedTasks);
    return populatedTasks;
  }

  async getTask(id: string): Promise<Tarea | null> {
    const d = await getDoc(doc(db, 'tareas', id));
    if (!d.exists()) {
      return null;
    }
    const data = d.data() as any;
    const task: Tarea = {
      id: d.id,
      proyecto_id: data.proyecto_id || '',
      usuario_id: data.usuario_id || '',
      titulo: data.titulo || '',
      descripcion: data.descripcion || '',
      prioridad: data.prioridad || 'Media',
      estado: this.normalizeTaskStatus(data.estado ?? data.status ?? data.state),
      fecha_limite: data.fecha_limite || '',
      created_at: data.created_at || new Date().toISOString(),
      updated_at: data.updated_at || data.created_at || new Date().toISOString()
    };

    const [proyectos, usuarios] = await Promise.all([this.getProjectsRaw(), this.getUsersRaw()]);
    return {
      ...task,
      proyecto: proyectos.find(p => p.id === task.proyecto_id),
      usuario: usuarios.find(u => u.id === task.usuario_id)
    };
  }

  async updateTask(id: string, data: Partial<NewTask>) {
    await setDoc(doc(db, 'tareas', id), {
      ...data,
      estado: this.normalizeTaskStatus(data.estado),
      updated_at: new Date().toISOString()
    }, { merge: true });

    await this.refreshTasksFromFirestore();
  }

  async deleteTask(id: string) {
    await deleteDoc(doc(db, 'tareas', id));
    await this.refreshTasksFromFirestore();
  }

  // Proyectos (colección: proyectos)
  async addProject(data: NewProject) {
    const created = await addDoc(collection(db, 'proyectos'), {
      ...data,
      created_at: new Date().toISOString()
    });

    await this.refreshProjectsFromFirestore();
    return created;
  }

  async getProjects(forceRefresh = false): Promise<Proyecto[]> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      this.proyectosSubject.next([]);
      return [];
    }

    const projects = await this.getProjectsRaw();
    const sortedProjects = projects.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    this.proyectosSubject.next(sortedProjects);
    return sortedProjects;
  }

  async updateProject(id: string, data: Partial<NewProject>) {
    await setDoc(doc(db, 'proyectos', id), data, { merge: true });
    await this.refreshProjectsFromFirestore();
  }

  async deleteProject(id: string) {
    await deleteDoc(doc(db, 'proyectos', id));
    await this.refreshProjectsFromFirestore();
  }

  // Usuarios (colección: usuarios)
  async addUser(data: Partial<Usuario>) {
    return await addDoc(collection(db, 'usuarios'), {
      ...data,
      created_at: new Date().toISOString()
    });
  }

  async getUsers(forceRefresh = false): Promise<Usuario[]> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      this.usuariosSubject.next([]);
      return [];
    }

    const users = await this.getUsersRaw();
    this.usuariosSubject.next(users);
    return users;
  }

  listenToProjects(callback: (projects: Proyecto[]) => void) {
    this.projectsListeners.add(callback);
    void this.ensureProjectsListener();

    return () => {
      this.projectsListeners.delete(callback);
      if (this.projectsListeners.size === 0) {
        this.stopProjectsListener();
      }
    };
  }

  listenToUsers(callback: (users: Usuario[]) => void) {
    this.usersListeners.add(callback);
    void this.ensureUsersListener();

    return () => {
      this.usersListeners.delete(callback);
      if (this.usersListeners.size === 0) {
        this.stopUsersListener();
      }
    };
  }

  listenToTasks(callback: (tasks: Tarea[]) => void) {
    this.tasksListeners.add(callback);
    void this.ensureTasksListener();

    return () => {
      this.tasksListeners.delete(callback);
      if (this.tasksListeners.size === 0) {
        this.stopTasksListener();
      }
    };
  }

  private async ensureProjectsListener() {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid || this.projectsListenerUnsub) {
      return;
    }

    this.projectsListenerUnsub = onSnapshot(collection(db, 'proyectos'), (snap) => {
      const projects = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          nombre: data.nombre || '',
          descripcion: data.descripcion || '',
          fecha_inicio: data.fecha_inicio || '',
          fecha_fin: data.fecha_fin || '',
          created_at: data.created_at || new Date().toISOString()
        } as Proyecto;
      });

      const sortedProjects = projects.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      this.proyectosSubject.next(sortedProjects);
      this.notifyProjectsListeners(sortedProjects);
    });
  }

  private async ensureTasksListener() {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid || this.tasksListenerUnsub) {
      return;
    }

    this.tasksListenerUnsub = onSnapshot(collection(db, 'tareas'), async (snap) => {
      const tasks = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          proyecto_id: this.getStringValue(data, ['proyecto_id', 'project_id', 'proyecto', 'project']),
          usuario_id: this.getStringValue(data, ['usuario_id', 'user_id', 'assigned_to', 'assignedUserId', 'userId', 'usuario', 'uid']),
          titulo: data.titulo || '',
          descripcion: data.descripcion || '',
          prioridad: data.prioridad || 'Media',
          estado: this.normalizeTaskStatus(data.estado ?? data.status ?? data.state),
          fecha_limite: data.fecha_limite || '',
          created_at: data.created_at || new Date().toISOString(),
          updated_at: data.updated_at || data.created_at || new Date().toISOString()
        } as Tarea;
      });

      const [proyectos, usuarios] = await Promise.all([this.getProjectsRaw(), this.getUsersRaw()]);
      const populatedTasks = tasks.map((task) => ({
        ...task,
        proyecto: proyectos.find((p) => p.id === task.proyecto_id),
        usuario: usuarios.find((u) => u.id === task.usuario_id)
      }));

      this.tareasSubject.next(populatedTasks);
      this.notifyTasksListeners(populatedTasks);
    });
  }

  private async ensureUsersListener() {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid || this.usersListenerUnsub) {
      return;
    }

    this.usersListenerUnsub = onSnapshot(collection(db, 'usuarios'), (snap) => {
      const users = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          uid: data.uid || d.id,
          email: data.email || data.correo || '',
          nombre: data.nombre || '',
          rol: data.rol || 'usuario',
          created_at: data.created_at || new Date().toISOString()
        } as Usuario;
      });

      const sortedUsers = users.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
      this.usuariosSubject.next(sortedUsers);
      this.notifyUsersListeners(sortedUsers);
    });
  }

  private notifyProjectsListeners(projects: Proyecto[]) {
    this.ngZone.run(() => {
      this.projectsListeners.forEach((callback) => callback(projects));
    });
  }

  private notifyTasksListeners(tasks: Tarea[]) {
    this.ngZone.run(() => {
      this.tasksListeners.forEach((callback) => callback(tasks));
    });
  }

  private notifyUsersListeners(users: Usuario[]) {
    this.ngZone.run(() => {
      this.usersListeners.forEach((callback) => callback(users));
    });
  }

  private stopProjectsListener() {
    this.projectsListenerUnsub?.();
    this.projectsListenerUnsub = undefined;
  }

  private stopTasksListener() {
    this.tasksListenerUnsub?.();
    this.tasksListenerUnsub = undefined;
  }

  private stopUsersListener() {
    this.usersListenerUnsub?.();
    this.usersListenerUnsub = undefined;
  }

  listenToCurrentUserProfile(uid: string, callback: (profile: Usuario | null) => void) {
    if (!uid) {
      callback(null);
      return () => undefined;
    }

    this.profileListeners.add(callback);
    if (this.activeProfileUid !== uid) {
      this.stopProfileListener();
      this.activeProfileUid = uid;
      this.profileListenerUnsub = onSnapshot(doc(db, 'usuarios', uid), (snap) => {
        this.ngZone.run(() => {
          if (!snap.exists()) {
            this.currentUserProfileSubject.next(null);
            this.profileListeners.forEach((listener) => listener(null));
            return;
          }

          const data = snap.data() as any;
          const profile = {
            id: snap.id,
            uid: data.uid || snap.id,
            email: data.email || data.correo || '',
            nombre: data.nombre || '',
            rol: data.rol || 'usuario',
            created_at: data.created_at || new Date().toISOString()
          } as Usuario;

          this.currentUserProfileSubject.next(profile);
          this.profileListeners.forEach((listener) => listener(profile));
        });
      });
    }

    return () => {
      this.profileListeners.delete(callback);
      if (this.profileListeners.size === 0) {
        this.stopProfileListener();
      }
    };
  }

  private stopProfileListener() {
    this.profileListenerUnsub?.();
    this.profileListenerUnsub = undefined;
    this.activeProfileUid = null;
  }

  async getCurrentUserProfile(): Promise<Usuario | null> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      return null;
    }

    const cachedProfile = this.currentUserProfileSubject.value;
    if (cachedProfile?.id === currentUser.uid) {
      return cachedProfile;
    }

    const snap = await getDoc(doc(db, 'usuarios', currentUser.uid));
    if (!snap.exists()) {
      return this.ensureCurrentUserProfile();
    }

    const data = snap.data() as any;
    const profile = {
      id: snap.id,
      uid: data.uid || snap.id,
      email: data.email || data.correo || '',
      nombre: data.nombre || '',
      rol: data.rol || 'usuario',
      created_at: data.created_at || new Date().toISOString()
    } as Usuario;

    this.currentUserProfileSubject.next(profile);
    return profile;
  }

  async ensureCurrentUserProfile(): Promise<Usuario | null> {
    const currentUser = await this.getCurrentUser();
    if (!currentUser?.uid) {
      return null;
    }

    const existingProfile = await this.getCurrentUserProfile();
    if (existingProfile) {
      return existingProfile;
    }

    const fallbackProfile: Usuario = {
      id: currentUser.uid,
      uid: currentUser.uid,
      email: currentUser.email || '',
      nombre: currentUser.email?.split('@')[0] || 'Usuario',
      rol: 'usuario',
      created_at: new Date().toISOString()
    };

    await setDoc(doc(db, 'usuarios', currentUser.uid), fallbackProfile, { merge: true });
    this.currentUserProfileSubject.next(fallbackProfile);
    return fallbackProfile;
  }

  async updateUser(id: string, data: Partial<Usuario>) {
    await setDoc(doc(db, 'usuarios', id), data, { merge: true });
  }

  async deleteUser(id: string) {
    await deleteDoc(doc(db, 'usuarios', id));
  }

  private async refreshTasksFromFirestore() {
    return await this.getTasks(true);
  }

  private async refreshProjectsFromFirestore() {
    return await this.getProjects(true);
  }

  private async populateTaskRelations(tasks: Tarea[]): Promise<Tarea[]> {
    const [proyectos, usuarios] = await Promise.all([this.getProjectsRaw(), this.getUsersRaw()]);
    return tasks.map(task => ({
      ...task,
      proyecto: proyectos.find(p => p.id === task.proyecto_id),
      usuario: usuarios.find(u => u.id === task.usuario_id)
    }));
  }
}
