import { Component, OnInit } from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {Appointment, Doctor} from '../../../../model/doctor.related.interfaces';
import {AppointmentService} from '../../../../services/appointmentService/appointment.service';
import {AuthService} from '../../../../services/authService/auth.service';
import {takeUntil} from 'rxjs/operators';
import {FormBuilder, FormGroup, Validators} from '@angular/forms';
import {Subject} from 'rxjs';
import {PatientServiceService} from '../../../../services/patientProfileService/patient-service.service';
import {DoctorService} from '../../../../services/doctorProfileService/doctor.service';
import {AppointmentBookingRequest} from '../../../../model/user.model';

@Component({
  selector: 'app-patient-appointment',
  templateUrl: './patient-appointment.component.html',
  styleUrls: ['./patient-appointment.component.css']
})
export class PatientAppointmentComponent implements OnInit {
  appointmentForm: FormGroup;
  selectedDoctor: Doctor | null = null;
  isLoading = true;
  isSubmitting = false;
  minDate: string;
  currentUserId: number | undefined;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private patientService: PatientServiceService,
    private doctorService: DoctorService
  ) {
    // Set minimum date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    this.minDate = tomorrow.toISOString().split('T')[0];

    this.appointmentForm = this.initializeForm();
  }

  ngOnInit(): void {
    this.currentUserId = this.authService.currentUserIdValue;
    this.loadDoctorData();
  }

  initializeForm(): FormGroup {
    return this.fb.group({
      appointmentDate: ['', Validators.required],
      startTime: ['', Validators.required],
      type: ['', Validators.required],
      reason: ['', [Validators.required, Validators.minLength(10)]],
      notes: [''],
      fee: [0],
      agreeToTerms: [false, Validators.requiredTrue]
    });
  }

  // Load doctor data from route params or navigation state
  loadDoctorData(): void {
    // Check for doctor passed via navigation state
    const navigation = this.router.getCurrentNavigation();
    // @ts-ignore
    if (navigation?.extras?.state.doctor) {
      this.selectedDoctor = navigation.extras.state.doctor;
      this.populateFormWithDoctor(this.selectedDoctor);
      this.isLoading = false;
      return;
    }

    // Check for doctorId in query params
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const doctorId = params.doctorId;
        if (doctorId) {
          this.fetchDoctorById(doctorId);
        } else {
          // No doctor selected, redirect back to dashboard
          alert('Please select a doctor first');
          this.router.navigate(['/patient-dashboard']);
        }
      });
  }

  // Fetch doctor by ID
  fetchDoctorById(doctorId: string): void {
    this.doctorService.getProfile()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (doctor) => {
          this.selectedDoctor = doctor;
          this.populateFormWithDoctor(doctor);
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading doctor:', error);
          // Use mock data for development
        }
      });
  }

  // Populate form with doctor information
  populateFormWithDoctor(doctor: Doctor | null): void {
    if (doctor) {
      this.appointmentForm.patchValue({
        fee: doctor.consultationFee || 0
      });
    }
  }

  // Submit appointment
  onSubmit(): void {
    if (this.appointmentForm.valid && this.selectedDoctor) {
      this.isSubmitting = true;

      const formValue = this.appointmentForm.value;

      // Combine date and start time to create appointmentDateTime
      const appointmentDate = new Date(formValue.appointmentDate);
      const [hours, minutes] = formValue.startTime.split(':');
      // tslint:disable-next-line:radix
      appointmentDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      // Format as ISO string with time: yyyy-MM-ddTHH:mm:ss
      const appointmentDateTime = appointmentDate.toISOString().slice(0, 19);

      // Create appointment request object matching API format
      const appointmentRequest = {
        // tslint:disable-next-line:radix
        patientId: this.currentUserId || null,
        // tslint:disable-next-line:radix
        doctorId: this.selectedDoctor.id || null,
        appointmentDateTime, // Format as yyyy-MM-ddTHH:mm:ss
        appointmentType: formValue.type,
        status: 'pending',
        doctorName: `Dr. ${this.selectedDoctor.firstName} ${this.selectedDoctor.lastName}`,
        consultationFee: formValue.fee,
        reason: formValue.reason
      };

      console.log('Appointment Request:', appointmentRequest);

      // Call service to book appointment
      this.patientService.bookAppointment(appointmentRequest)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.isSubmitting = false;
            alert('Appointment booked successfully! You will receive a confirmation email shortly.');
            this.router.navigate(['/patient-dashboard']);
          },
          error: (error) => {
            this.isSubmitting = false;
            console.error('Error booking appointment:', error);
            alert('Failed to book appointment. Please try again.');
          }
        });
    } else {
      // Mark all fields as touched to show validation errors
      Object.keys(this.appointmentForm.controls).forEach(key => {
        this.appointmentForm.get(key)?.markAsTouched();
      });
      alert('Please fill in all required fields correctly.');
    }
  }

  // Navigation
  goBack(): void {
    this.router.navigate(['/patient-dashboard']);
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
}
