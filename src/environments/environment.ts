import { initializeApp } from 'firebase/app';

export const firebaseConfig = {
  apiKey: 'AIzaSyANU1cqR3RRoLrc6s90lx9wLpe-s0m4oT4',
  authDomain: 'gestion-tareas-cba.firebaseapp.com',
  projectId: 'gestion-tareas-cba',
  storageBucket: 'gestion-tareas-cba.firebasestorage.app',
  messagingSenderId: '678456471593',
  appId: '1:678456471593:web:352cfc9aa2fbde7f072c38',
  measurementId: 'G-TDWY1G4HDW'
};

export const environment = {
  production: false,
  firebaseConfig
};

export const firebaseApp = initializeApp(firebaseConfig);
