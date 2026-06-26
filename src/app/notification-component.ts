import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AsyncPipe } from '@angular/common';
import { Observable } from 'rxjs';
import { Notification, NotificationService } from './services/notification.service';

@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [CommonModule, AsyncPipe],
  template: `
    <div *ngIf="notification$ | async as notification" class="notification {{ notification.type }}">
      {{ notification.message }}
    </div>
  `,
  styles: [
    `
      .notification {
        position: fixed;
        right: 20px;
        top: 90px;
        z-index: 999;
        padding: 18px 24px;
        border-radius: 20px;
        box-shadow: 0 18px 40px rgba(27, 41, 49, 0.12);
        font-weight: 600;
        min-width: 260px;
        max-width: 320px;
        color: #1e323f;
      }
      .notification.success {
        background: rgba(199, 236, 204, 0.95);
        border: 1px solid rgba(84, 182, 118, 0.35);
      }
      .notification.error {
        background: rgba(255, 180, 162, 0.95);
        border: 1px solid rgba(230, 115, 88, 0.35);
      }
      .notification.info {
        background: rgba(189, 224, 254, 0.95);
        border: 1px solid rgba(102, 162, 232, 0.35);
      }
    `
  ]
})
export class NotificationComponent {
  notification$: Observable<Notification | null>;

  constructor(private notificationService: NotificationService) {
    this.notification$ = this.notificationService.notification$;
  }
}
