import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-signin',
  standalone: true,
  imports: [
    CommonModule, 
    MatButtonModule, 
    MatCardModule, 
    MatIconModule, 
    ReactiveFormsModule, 
    MatFormFieldModule, 
    MatInputModule
  ],
  templateUrl: './signin.html',
  styleUrl: './signin.css',
})
export class Signin implements OnInit {
  authService = inject(AuthService);
  router = inject(Router);
  fb = inject(FormBuilder);

  viewMode: 'login' | 'signup' | 'link' = 'login';
  errorMessage: string = '';

  authForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: [''],
    confirmPassword: ['']
  });

  ngOnInit() {
    this.authService.checkMagicLink();
    if (this.authService.isAuthenticated()) {
        this.router.navigate(['/home']);
    }
  }

  toggleView(mode: 'login' | 'signup' | 'link') {
    this.viewMode = mode;
    this.errorMessage = '';
    this.authForm.reset();
  }

  async submitForm() {
    if (this.authForm.invalid) return;
    this.errorMessage = '';
    const { email, password, confirmPassword } = this.authForm.value;

    try {
      if (this.viewMode === 'login') {
        if (!password) {
          this.errorMessage = 'Password is required for login';
          return;
        }
        await this.authService.signInWithEmail(email, password);
        this.router.navigate(['/home']);
      } else if (this.viewMode === 'signup') {
        if (!password || password.length < 6) {
          this.errorMessage = 'Password must be at least 6 characters long';
          return;
        }
        if (password !== confirmPassword) {
          this.errorMessage = 'Passwords do not match';
          return;
        }
        await this.authService.signUpWithEmail(email, password);
        this.router.navigate(['/home']);
      } else if (this.viewMode === 'link') {
        await this.authService.sendMagicLink(email);
        alert('Check your email for the login link!');
        this.toggleView('login');
      }
    } catch (error: any) {
      if (error.code === 'auth/invalid-credential') {
         this.errorMessage = 'Invalid email or password.';
      } else if (error.code === 'auth/email-already-in-use') {
         this.errorMessage = 'Email is already in use by another account.';
      } else {
         this.errorMessage = error.message || 'An error occurred during authentication.';
      }
      console.error('Authentication Error', error);
    }
  }

  async signInGoogle() {
    try {
      await this.authService.signInWithGoogle();
      this.router.navigate(['/home']);
    } catch (error) {
      console.error('Google Sign In failed', error);
      this.errorMessage = 'Google Sign In failed';
    }
  }

  async signInGuest() {
    try {
      await this.authService.signInAsGuest();
      this.router.navigate(['/home']);
    } catch (error) {
      console.error('Guest Sign In failed', error);
      this.authService.activate();
      this.router.navigate(['/home']);
    }
  }
}
