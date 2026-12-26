import { Injectable, signal, inject, computed } from '@angular/core';
import { Auth, GoogleAuthProvider, signInWithPopup, signOut, user, User, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink } from '@angular/fire/auth';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private auth: Auth = inject(Auth);
    
    // Signal to track user state
    currentUser = signal<User | null>(null);

    /** True once a real Firebase user (Google or email) is signed in. */
    isSignedIn = computed(() => this.currentUser() !== null);

    constructor() {
        // Subscribe to auth state changes
        user(this.auth).subscribe((u: User | null) => {
            this.currentUser.set(u);
        });

        // Sign-in is optional, so the old client-side "activated" flag is no
        // longer used. Remove it from browsers that still have it.
        localStorage.removeItem('isActivated');
    }

    async signInWithGoogle() {
        const provider = new GoogleAuthProvider();
        try {
            const result = await signInWithPopup(this.auth, provider);
            return result.user;
        } catch (error) {
            console.error('Error signing in with Google', error);
            throw error;
        }
    }

    async signInWithEmail(email: string, pass: string) {
        try {
            const result = await signInWithEmailAndPassword(this.auth, email, pass);
            return result.user;
        } catch (error) {
            console.error('Error signing in with Email', error);
            throw error;
        }
    }

    async signUpWithEmail(email: string, pass: string) {
        try {
            const result = await createUserWithEmailAndPassword(this.auth, email, pass);
            return result.user;
        } catch (error) {
            console.error('Error signing up with Email', error);
            throw error;
        }
    }

    async sendMagicLink(email: string) {
        const actionCodeSettings = {
            url: window.location.href,
            handleCodeInApp: true
        };
        try {
            await sendSignInLinkToEmail(this.auth, email, actionCodeSettings);
            window.localStorage.setItem('emailForSignIn', email);
        } catch (error) {
            console.error('Error sending magic link', error);
            throw error;
        }
    }

    checkMagicLink() {
        if (isSignInWithEmailLink(this.auth, window.location.href)) {
            let email = window.localStorage.getItem('emailForSignIn');
            if (!email) {
                email = window.prompt('Please provide your email for confirmation');
            }
            if (email) {
                signInWithEmailLink(this.auth, email, window.location.href)
                    .then((result) => {
                        window.localStorage.removeItem('emailForSignIn');
                    })
                    .catch((error) => console.error('Error signing in with link', error));
            }
        }
    }

    async signOut() {
        try {
            await signOut(this.auth);
        } catch (error) {
            console.error('Error signing out', error);
        }
    }

}
