import { Routes } from '@angular/router';

import { Login} from './login/login';
import { Register } from './register/register';
import { Dashboard } from './dashboard/dashboard';
import { Proyectos } from './proyectos/proyectos';
import { Tareas } from './tareas/tareas';
import { Usuarios } from './usuarios/usuarios';
import { authGuard, publicOnlyGuard } from './auth.guard';

export const routes: Routes = [

  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },

  {
    path: 'login',
    component: Login,
    canActivate: [publicOnlyGuard]
  },

  {
    path: 'register',
    component: Register,
    canActivate: [publicOnlyGuard]
  },

  {
    path: 'dashboard',
    component: Dashboard,
    canActivate: [authGuard]
  },

  {
    path: 'proyectos',
    component: Proyectos,
    canActivate: [authGuard]
  },

  {
    path: 'tareas',
    component: Tareas,
    canActivate: [authGuard]
  },

  {
    path: 'usuarios',
    component: Usuarios,
    canActivate: [authGuard]
  },

  {
    path: '**',
    redirectTo: 'dashboard'
  }


];
