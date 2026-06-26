import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Notification {
  type: 'success' | 'error' | 'info';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private notificationSubject = new BehaviorSubject<Notification | null>(null);
  notification$ = this.notificationSubject.asObservable();

  showSuccess(message: string) {
    this.notify({ type: 'success', message });
  }

  showError(message: string) {
    this.notify({ type: 'error', message });
  }

  showInfo(message: string) {
    this.notify({ type: 'info', message });
  }

  clear() {
    this.notificationSubject.next(null);
  }

  private notify(notification: Notification) {
    this.notificationSubject.next(notification);
    setTimeout(() => this.clear(), 3500);
  }
}
