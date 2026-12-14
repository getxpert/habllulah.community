import { Routes } from '@angular/router';
import { Home } from '../components/home/home';
import { Dashboard } from '../components/dashboard/dashboard';
import { Signin } from '../components/user_account/signin/signin';

export const routes: Routes = [
    { path: '', redirectTo: 'home', pathMatch: 'full' },
    { path: 'signin', component: Signin },
    { path: 'dashboard', component: Dashboard },
    { path: 'home', component: Home },
    { path: '**', redirectTo: 'home' }
];
