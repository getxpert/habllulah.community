import { EnvironmentProviders, Provider, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AuthService } from '../services/auth.service';

/** A stand-in for AuthService so component tests don't need Firebase. */
export const mockAuthService = {
  currentUser: signal(null),
  isActivated: signal(false),
  isAuthenticated: () => false,
  activate: () => {},
  deactivate: async () => {},
  signInWithGoogle: async () => null,
  signInWithEmail: async () => null,
  signUpWithEmail: async () => null,
  sendMagicLink: async () => {},
  checkMagicLink: () => {},
  signInAsGuest: async () => null,
};

/** Providers most component tests need: HTTP (mocked), router, no animations, mocked auth. */
export const commonTestProviders: (Provider | EnvironmentProviders)[] = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
  provideNoopAnimations(),
  { provide: AuthService, useValue: mockAuthService },
];
