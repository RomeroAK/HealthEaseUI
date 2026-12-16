import { environment } from '../../../environments/environment';
import { Injectable } from '@angular/core';
import {BehaviorSubject, Observable, throwError} from 'rxjs';
import {HttpClient, HttpHeaders} from '@angular/common/http';
import {AuthService} from '../authService/auth.service';
import {catchError, tap} from 'rxjs/operators';

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private apiUrl = environment.apiUrl + '/notifications';
  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);
  public notifications$ = this.notificationsSubject.asObservable();
  public unreadCount$ = this.unreadCountSubject.asObservable();
  public get currentUserId(): number | undefined { return this.authService.currentUserIdValue; }

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    this.authService.currentUser$.subscribe(() => {
      this.notificationsSubject.next([]);
      this.unreadCountSubject.next(0);
    });
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders();
  }

  private handleError(error: any): Observable<never> {

    return throwError(error);
  }

  // =======================
  // NOTIFICATION MANAGEMENT
  // =======================

  getUserNotifications(): Observable<Notification[]> {
    return this.http.get<Notification[]>(
      `${this.apiUrl}/${this.currentUserId}/notifications`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(notifications => {
        this.notificationsSubject.next(notifications);
        this.updateUnreadCount(notifications);
      }),
      catchError(this.handleError)
    );
  }

  getUnreadNotifications(): Observable<Notification[]> {
    return this.http.get<Notification[]>(
      `${this.apiUrl}/${this.currentUserId}/notifications/unread`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(this.handleError)
    );
  }

  markAsRead(notificationId: string): Observable<Notification> {
    return this.http.put<Notification>(
      `${this.apiUrl}/${this.currentUserId}/notifications/${notificationId}/read`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(() => this.getUserNotifications().subscribe()),
      catchError(this.handleError)
    );
  }

  markAllAsRead(): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/${this.currentUserId}/notifications/read-all`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(() => this.getUserNotifications().subscribe()),
      catchError(this.handleError)
    );
  }

  deleteNotification(notificationId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/${this.currentUserId}/notifications/${notificationId}`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(() => this.getUserNotifications().subscribe()),
      catchError(this.handleError)
    );
  }

  getUnreadCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(
      `${this.apiUrl}/${this.currentUserId}/notifications/unread-count`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(result => this.unreadCountSubject.next(result.count)),
      catchError(this.handleError)
    );
  }

  // =======================
  // UTILITY METHODS
  // =======================

  private updateUnreadCount(notifications: Notification[]): void {
    const unreadCount = notifications.filter(n => !n.read).length;
    this.unreadCountSubject.next(unreadCount);
  }
}
