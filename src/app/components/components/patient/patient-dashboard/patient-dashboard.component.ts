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
            console.error('Error loading appointments:', error);
            this.isLoading = false;
            // Load mock data for development
            this.loadMockAppointments();
          }
        });
    } else {
      this.loadMockAppointments();
    }
  }

  // Load doctors
  loadDoctors(): void {
    this.patientService.getAllDoctors()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.doctors = data;
          this.filteredDoctors = data;
          this.extractSpecializations();
        },
        error: (error) => {
          console.error('Error loading doctors:', error);
          // Load mock data for development
          this.loadMockDoctors();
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
    this.router.navigate(['/patient-view-profile']);
  }

  logout(): void {
    if (confirm('Are you sure you want to logout?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }

  bookNewAppointment(): void {
    this.router.navigate(['/book-appointment']);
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
    this.router.navigate(['patient', 'appointment'], {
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

  // Mock data for development/testing
  loadMockAppointments(): void {
    this.appointments = [
      {
        id: 1,
        appointmentDate: new Date(2025, 9, 15),
        startTime: '10:00',
        endTime: '10:30',
        doctorName: 'Dr. Sarah Johnson',
        specialization: 'Cardiology',
        type: 'in_person',
        status: 'confirmed',
        fee: 800,
        reason: 'Annual heart checkup',
        notes: 'Please bring previous medical records'
      },
      {
        id: 2,
        appointmentDate: new Date(2025, 9, 20),
        startTime: '14:00',
        endTime: '14:30',
        doctorName: 'Dr. Michael Brown',
        specialization: 'General Practice',
        type: 'virtual',
        status: 'pending',
        fee: 500,
        reason: 'Follow-up consultation',
        notes: null
      },
      {
        id: 3,
        appointmentDate: new Date(2025, 8, 5),
        startTime: '09:00',
        endTime: '09:30',
        doctorName: 'Dr. Emily Davis',
        specialization: 'Dermatology',
        type: 'in_person',
        status: 'completed',
        fee: 650,
        reason: 'Skin examination',
        notes: 'Prescription provided'
      }
    ];
    this.isLoading = false;
  }

  loadMockDoctors(): void {
    this.doctors = [
      {
        id: 1,
        name: 'Dr. Sarah Johnson',
        specialty: 'Cardiology',
        email: 'sarah.johnson@hospital.com',
        telephone: '+27 82 123 4567',
        hospitalName: 'Johannesburg General Hospital',
        consultationFee: 800,
        acceptedInsurance: 'GEMS, Discovery, Momentum',
        rating: 4.8
      },
      {
        id: 2,
        name: 'Dr. Michael Brown',
        specialty: 'General Practice',
        email: 'michael.brown@clinic.com',
        telephone: '+27 83 234 5678',
        hospitalName: 'Sandton Medical Centre',
        consultationFee: 500,
        acceptedInsurance: 'GEMS, Bonitas',
        rating: 4.6
      },
      {
        id: 3,
        name: 'Dr. Emily Davis',
        specialty: 'Dermatology',
        email: 'emily.davis@skincare.com',
        telephone: '+27 84 345 6789',
        hospitalName: 'Rosebank Skin Clinic',
        consultationFee: 650,
        acceptedInsurance: 'Discovery, Momentum, Hippo',
        rating: 4.9
      },
      {
        id: 4,
        name: 'Dr. David Wilson',
        specialty: 'Pediatrics',
        email: 'david.wilson@kids.com',
        telephone: '+27 85 456 7890',
        hospitalName: 'Children\'s Hospital Gauteng',
        consultationFee: 600,
        acceptedInsurance: 'GEMS, Discovery',
        rating: 4.7
      },
      {
        id: 5,
        name: 'Dr. Thandiwe Nkosi',
        specialty: 'Gynecology',
        email: 'thandiwe.nkosi@womenshealth.com',
        telephone: '+27 86 567 8901',
        hospitalName: 'Midrand Women\'s Clinic',
        consultationFee: 750,
        acceptedInsurance: 'All major medical aids',
        rating: 4.8
      }
    ];
    this.filteredDoctors = this.doctors;
    this.extractSpecializations();
  }
}
