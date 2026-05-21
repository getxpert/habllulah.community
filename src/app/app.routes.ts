import { Routes } from '@angular/router';
import { Home } from '../components/home/home';
import { Dashboard } from '../components/dashboard/dashboard';
import { Loading } from '../components/loading/loading';
import { Signin } from '../components/user_account/signin/signin';
import { authGuard } from '../guards/auth.guard';

export const routes: Routes = [
    { path: '', redirectTo: 'signin', pathMatch: 'full' },
    { path: 'signin', component: Signin },
    { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
    { path: 'home', component: Home, canActivate: [authGuard] },
    { path: '**', redirectTo: 'signin' }
];
