import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FirebaseService } from '../services/firebase.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;
  let firebaseServiceStub: jasmine.SpyObj<FirebaseService>;

  beforeEach(async () => {
    firebaseServiceStub = jasmine.createSpyObj<FirebaseService>('FirebaseService', [
      'getProjects',
      'getTasks',
      'getCurrentUser',
      'getCurrentUserProfile',
      'listenToProjects',
      'listenToTasks',
      'listenToCurrentUserProfile'
    ]);

    firebaseServiceStub.getProjects.and.resolveTo([]);
    firebaseServiceStub.getTasks.and.resolveTo([]);
    firebaseServiceStub.getCurrentUser.and.resolveTo(null);
    firebaseServiceStub.getCurrentUserProfile.and.resolveTo(null);
    firebaseServiceStub.listenToProjects.and.returnValue(() => undefined);
    firebaseServiceStub.listenToTasks.and.returnValue(() => undefined);
    firebaseServiceStub.listenToCurrentUserProfile.and.returnValue(() => undefined);

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [{ provide: FirebaseService, useValue: firebaseServiceStub }]
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should count tasks regardless of status formatting from Firestore', async () => {
    firebaseServiceStub.getCurrentUser.and.resolveTo({ uid: 'user-1', email: 'user@example.com' } as any);
    firebaseServiceStub.getCurrentUserProfile.and.resolveTo({
      id: 'user-1',
      uid: 'user-1',
      email: 'user@example.com',
      nombre: 'Usuario',
      rol: 'usuario'
    } as any);
    firebaseServiceStub.getProjects.and.resolveTo([{ id: 'project-1' } as any]);
    firebaseServiceStub.getTasks.and.resolveTo([
      { usuario_id: 'user-1', estado: '  pendiente  ' },
      { usuario_id: 'user-1', estado: 'EN PROGRESO' },
      { usuario_id: 'user-1', estado: 'completada' }
    ] as any);

    await component.ngOnInit();

    expect(component.pendientes).toBe(1);
    expect(component.progreso).toBe(1);
    expect(component.completadas).toBe(1);
  });
});
