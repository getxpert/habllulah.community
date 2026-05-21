import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-qheader',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule, MatToolbarModule, MatMenuModule],
  templateUrl: './qheader.html',
  styleUrl: './qheader.css',
})
export class Qheader {
  authService = inject(AuthService);
  router = inject(Router);

  async signOut() {
    await this.authService.deactivate();
    this.router.navigate(['/signin']);
  }

  viewProfile() {
    this.router.navigate(['/profile']);
  }
}

