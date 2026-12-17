import { Injectable } from '@angular/core';
import {BehaviorSubject, Observable, of, throwError} from 'rxjs';
import {AuthService} from '../authService/auth.service';
import {
  Appointment,
  Doctor, DoctorSearchCriteria, DoctorSearchResult,
  DoctorSpecialization,
  DoctorStatistics,
  MedicalRecord,
  Medication,
  WorkingHours
} from '../../model/doctor.related.interfaces';
import {catchError, map, shareReplay, tap} from 'rxjs/operators';
import {HttpClient, HttpHeaders, HttpParams} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import {Patient} from '../../model/patient.model';
import {ApiResponseDto} from '../../model/ApiResponseDto';

@Injectable({
  providedIn: 'root'
})
export class DoctorService {


  private apiUrl = environment.apiUrl + '/doctors';
  private currentDoctorSubject = new BehaviorSubject<Doctor | null>(null);
  private doctorsCache = new Map<string, Doctor>();
  private get currentDoctorId(): number | undefined { return this.authService.currentUserIdValue; }

  constructor(private http: HttpClient, private authService: AuthService) {
    this.authService.currentUser$.subscribe(() => {
      this.doctorsCache.clear();
      this.currentDoctorSubject.next(null);
    });
  }

  loadCurrentDoctor(): void {
    const currentUser = this.authService.currentUserValue;
    if (currentUser && currentUser.role?.toLowerCase() === 'doctor') {
      this.getProfile().subscribe({
        next: (doctor) => {
          this.currentDoctorSubject.next(doctor);
        },
        error: (error) => {

          this.currentDoctorSubject.next(null);
        }
      });
    }
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders();
  }

  private handleError(error: any): Observable<never> {

    return throwError(error);
  }

  getProfile(): Observable<Doctor> {
    return this.http.get<ApiResponseDto>(`${this.apiUrl}/${this.currentDoctorId}/doctor/profiles/get-by-id`, {
      headers: this.getHeaders()
    }).pipe(
      map(response => response.data as Doctor), // 👈 Extract and cast the doctor object
      tap(doctor => this.currentDoctorSubject.next(doctor)),
      catchError(this.handleError)
    );
  }
  updateProfile(profileData: any): Observable<Doctor> {
    return this.http.put<ApiResponseDto>( `${this.apiUrl}/${this.currentDoctorId}/doctor/profiles/update` , profileData,  {
      headers: this.getHeaders()
    }).pipe(
      map(response => response.data as Doctor),
      tap(doctor => {
        this.currentDoctorSubject.next(doctor);
      }),
      catchError(this.handleError)
    );
  }
  getAvailableTimeSlots(doctorId: number, date1: Date): void{
    const dateStr = date1.toISOString().split('T')[0];
    this.http.get<ApiResponseDto>(`${this.apiUrl}/${doctorId}/doctor/appointments/available-slots`, {
      headers: this.getHeaders(),
      params: new HttpParams().set('date', dateStr)
    }).pipe(
      map(response => response.data as string[]),
      catchError(this.handleError)
    ).subscribe({
      next: (slots) => {

      },
      error: (error) => {

      }
    });
  }

  getAllAppointments(userId: number | undefined): Observable<Appointment[]> {
    return this.http.get<ApiResponseDto>(`${this.apiUrl}/service/${userId}/doctor/appointments/get-all`, {
      headers: this.getHeaders()
    }).pipe(
      map(response => {
        if (response.success && Array.isArray(response.data)) {
          return response.data as Appointment[];
        } else {
          throw new Error(response.message || 'Failed to fetch appointments');
        }
      }),
      catchError(this.handleError)
    );
  }

  getAllPatients(userId: number | undefined): Observable<Patient[]> {
   return  this.http.get<ApiResponseDto>(`${this.apiUrl}/service/${userId}/doctor/patients/get-all`, {
      headers: this.getHeaders()
    }).pipe(
     map(response => {
       if (response.success && Array.isArray(response.data)) {
         return response.data as Patient[];
       } else {
         throw new Error(response.message || 'Failed to fetch doctors');
       }
     }),
     catchError(this.handleError)
   );
  }
  updateAppointmentStatus(appointmentId: string | number, action: 'accept' | 'complete' | 'cancel'): Observable<Appointment> {
    return this.http.put<ApiResponseDto>(`${this.apiUrl}/service/${this.currentDoctorId}/doctor/appointments/${appointmentId}/${action}`, {}).pipe(
      map(response => {
        if (!response.success || !response.data) { throw new Error(response.message); }
        return response.data as Appointment;
      })
    );
  }
}
