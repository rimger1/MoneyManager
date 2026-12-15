import { Routes } from '@angular/router';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { LoginComponent } from './components/login/login.component';
import { RegistrationComponent } from './components/registration/registration.component';
import { authGuard, guestGuard, logoutGuard } from './guards/auth.guard';
import { WalletsComponent } from './components/wallets/wallets.component';
import { TransactionsComponent } from './components/transactions/transactions.component';
import { RecurringComponent } from './components/recurring/recurring.component';
import { CategoriesComponent } from './components/categories/categories.component';
import { StatisticsComponent } from './components/statistics/statistics.component';
import { ProfileComponent } from './components/profile/profile.component';
import { CalendarComponent } from './components/calendar/calendar.component';
import { TransfersComponent } from './components/transfers/transfers.component';

export const routes: Routes = [
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
    { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
    { path: 'registration', component: RegistrationComponent, canActivate: [guestGuard] },
    { path: 'logout', component: LoginComponent, canActivate: [logoutGuard] },
    { path: 'wallets', component: WalletsComponent, canActivate: [authGuard] },
    { path: 'transactions', component: TransactionsComponent, canActivate: [authGuard] },
    { path: 'recurring', component: RecurringComponent, canActivate: [authGuard] },
    { path: 'categories', component: CategoriesComponent, canActivate: [authGuard] },
    { path: 'statistics', component: StatisticsComponent, canActivate: [authGuard] },
    { path: 'profile', component: ProfileComponent, canActivate: [authGuard] },
    { path: 'calendar', component: CalendarComponent, canActivate: [authGuard] },
    { path: 'transfers', component: TransfersComponent, canActivate: [authGuard] },
    { path: '**', redirectTo: 'dashboard' },
];