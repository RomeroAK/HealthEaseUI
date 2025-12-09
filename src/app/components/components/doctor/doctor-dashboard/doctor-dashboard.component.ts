import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import {Appointment} from '../../../../model/doctor.related.interfaces';
import {Patient} from '../../../../model/patient.model';
import {AuthService} from '../../../../services/authService/auth.service';
import {DoctorService} from '../../../../services/doctorProfileService/doctor.service';

@Component({
  selector: 'app-doctor-dashboard',
  templateUrl: './doctor-dashboard.component.html',
  styleUrls: ['./doctor-dashboard.component.css']
})
export class DoctorDashboardComponent implements OnInit, OnDestroy {
  doctorName = '';
  isLoading = true;
  upcomingAppointments: Appointment[] = [];
  patients: Patient[] = [];
  filteredPatients: Patient[] = [];
  searchTerm = '';
  currentUserId = this.authService.currentUserIdValue;

  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private doctorService: DoctorService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadDoctorInfo();
    this.loadAppointments();
    this.loadPatients();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Load doctor information
  loadDoctorInfo(): void {
    const currentUser = this.authService.currentUserValue;
    if (currentUser) {
      this.doctorService.getProfile()
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (doctor) => {
            if (doctor) {
              this.doctorName = `${doctor.firstName} ${doctor.lastName}`;
            }
          },
          error: (error) => {
            console.error('Error loading doctor profile:', error);
          }
        });
    }
  }

  // Load appointments
  loadAppointments(): void {
    this.doctorService.getAllAppointments(this.currentUserId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (appointments) => {
          this.upcomingAppointments = appointments.sort((a, b) =>
            new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime()
          );
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading appointments:', error);
        }
      });
  }

  // Load patients
  loadPatients(): void {
    this.doctorService.getAllPatients(this.currentUserId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (patients) => {
          this.patients = patients;
          this.filteredPatients = patients;
        },
        error: (error) => {
          console.error('Error loading patients:', error);
        }
      });
  }
  // Navigation methods
  viewProfile(): void {
    this.router.navigate(['/doctor-profile']);
  }

  logout(): void {
    if (confirm('Are you sure you want to logout?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }

  // Appointment methods
  refreshAppointments(): void {
    this.isLoading = true;
    this.loadAppointments();
  }

  viewAppointmentDetails(appointment: Appointment): void {
    // Navigate to appointment details page
    this.router.navigate(['/appointments', appointment.id]);
  }

  startConsultation(appointment: Appointment): void {
    // Navigate to consultation/video call page
    this.router.navigate(['/consultation', appointment.id]);
  }

  getTodayAppointments(): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.upcomingAppointments.filter(apt => {
      const aptDate = new Date(apt.appointmentDate);
      aptDate.setHours(0, 0, 0, 0);
      return aptDate.getTime() === today.getTime();
    }).length;
  }

  // Patient methods
  filterPatients(): void {
    if (!this.searchTerm.trim()) {
      this.filteredPatients = this.patients;
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredPatients = this.patients.filter(patient =>
        patient.firstName.toLowerCase().includes(term) ||
        patient.email?.toLowerCase().includes(term)
      );
    }
  }

  viewPatientDetails(patient: Patient): void {
    // Navigate to patient details page
    this.router.navigate(['/patients', patient.idNumber]);
  }

  viewMedicalHistory(patient: Patient): void {
    // Navigate to patient medical history page
    this.router.navigate(['/patients', patient.idNumber, 'medical-history']);
  }

  getInitials(name: string): string {
    const names = name.split(' ');
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }

  // Formatting methods
  formatDay(date: Date): string {
    return new Date(date).getDate().toString();
  }

  formatMonth(date: Date): string {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
      'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return months[new Date(date).getMonth()];
  }

  formatTime(time: string): string {
    return time;
  }

  formatDate(date: Date | undefined): string {
    if (!date) { return 'N/A'; }
    const d = new Date(date);
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    };
    return d.toLocaleDateString('en-ZA', options);
  }
}
