import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../../services/authService/auth.service';
import { PatientServiceService } from '../../../../services/patientProfileService/patient-service.service';
import { Appointment, Doctor } from '../../../../model/doctor.related.interfaces';

@Component({
  selector: 'app-patient-dashboard',
  templateUrl: './patient-dashboard.component.html',
  styleUrls: ['./patient-dashboard.component.css']
})
export class PatientDashboardComponent implements OnInit, OnDestroy {
  user: any;
  appointments: any[] = [];
  doctors: any[] = [];
  filteredDoctors: any[] = [];
  isLoading = true;
  appointmentsError = false;
  doctorsError = false;
  searchTerm = '';
  selectedSpecialization = '';
  specializations: string[] = [];
  showAiChat = false;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private patientService: PatientServiceService,
    private authService: AuthService
  ) {
    const nav = this.router.getCurrentNavigation();
  }

  ngOnInit(): void {
    this.loadUserInfo();
    this.loadAppointments();
    this.loadDoctors();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Load user information
  loadUserInfo(): void {
    this.user = this.authService.currentUserValue;
  }

  // Load appointments
  loadAppointments(): void {
    this.appointmentsError = false;
    if (this.user?.id) {
      this.patientService.getAppointments(this.user.id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (data) => {
            this.appointments = data.sort((a, b) =>
              new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime()
            );
            this.isLoading = false;
          },
          error: (error) => {
            this.appointmentsError = true;
            this.isLoading = false;
            this.appointments = [];
          }
        });
    } else {
      this.appointmentsError = true;
      this.appointments = [];
      this.isLoading = false;
    }
  }

  // Load doctors
  loadDoctors(): void {
    this.doctorsError = false;
    this.patientService.getAllDoctors()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.doctors = data;
          this.filteredDoctors = data;
          this.extractSpecializations();
        },
        error: (error) => {
          this.doctorsError = true;
          this.doctors = [];
          this.filteredDoctors = [];
          this.specializations = [];
        }
      });
  }

  // Extract unique specializations from doctors
  extractSpecializations(): void {
    const specs = new Set<string>();
    this.doctors.forEach(doctor => {
      if (doctor.specialty) {
        specs.add(doctor.specialty);
      }
    });
    this.specializations = Array.from(specs).sort();
  }

  // Filter doctors based on search term and specialization
  filterDoctors(): void {
    let filtered = this.doctors;

    // Filter by search term
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(doctor =>
        doctor.name.toLowerCase().includes(term) ||
        doctor.specialty?.toLowerCase().includes(term) ||
        doctor.email?.toLowerCase().includes(term)
      );
    }

    // Filter by specialization
    if (this.selectedSpecialization) {
      filtered = filtered.filter(doctor =>
        doctor.specialty === this.selectedSpecialization
      );
    }

    this.filteredDoctors = filtered;
  }

  // Get upcoming appointments count
  getUpcomingAppointments(): number {
    const now = new Date();
    return this.appointments.filter(apt => {
      const aptDate = new Date(apt.appointmentDate);
      return aptDate >= now && apt.status !== 'cancelled' && apt.status !== 'completed';
    }).length;
  }

  // Navigation methods
  viewProfile(): void {
    this.router.navigate(['/patient/patient-view-profile']);
  }

  logout(): void {
    if (confirm('Are you sure you want to logout?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }

  bookNewAppointment(): void {
    this.router.navigate(['/patient/appointments']);
  }

  viewAppointmentDetails(appointment: any): void {
    this.router.navigate(['/appointment-details', appointment.id]);
  }

  cancelAppointment(id: number): void {
    if (confirm('Are you sure you want to cancel this appointment?')) {
      this.patientService.cancelAppointment(id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            alert('Appointment cancelled successfully');
            this.loadAppointments();
          },
          error: (error) => {
            console.error('Error cancelling appointment:', error);
            alert('Failed to cancel appointment. Please try again.');
          }
        });
    }
  }

  viewDoctorProfile(doctor: any): void {
    this.router.navigate(['/doctor-profile', doctor.id]);
  }

  bookAppointmentWithDoctor(doctor: any): void {
    this.router.navigate(['patient', 'appointments'], {
      queryParams: { doctorId: doctor.id }
    });
  }

  openAiAssistant(): void {
    // Open AI assistant chat modal
    this.showAiChat = true;
  }

  closeAiAssistant(): void {
    // Close AI assistant chat modal
    this.showAiChat = false;
  }

  // Utility methods
  getDoctorInitials(name: string): string {
    if (!name) { return 'DR'; }
    const names = name.split(' ');
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }

  formatDate(date: Date | string): string {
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
