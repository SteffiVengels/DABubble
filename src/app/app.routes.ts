import { Routes } from '@angular/router';
import { AuthLayout } from './shared/auth/auth-layout/auth-layout';
import { LogIn } from './shared/auth/auth-layout/log-in/log-in';
import { SignUp } from './shared/auth/auth-layout/sign-up/sign-up';
import { ResetPassword } from './shared/auth/auth-layout/reset-password/reset-password';
import { LegalNotice } from './shared/legal-notice/legal-notice';
import { PrivacyPolice } from './shared/privacy-police/privacy-police';
import { Messenger } from './shared/messenger/messenger';
import { NewPassword } from './shared/auth/auth-layout/new-password/new-password';
import { authGuard, guestGuard } from './auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'auth/login', pathMatch: 'full' },
  {
    path: 'auth',
    component: AuthLayout,
    children: [
      { path: 'login', component: LogIn, canActivate: [guestGuard] },
      { path: 'signup', component: SignUp, canActivate: [guestGuard] },
      { path: 'reset-password', component: ResetPassword, canActivate: [guestGuard] },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      { path: 'new-password', component: NewPassword },

    ],
  },
  { path: 'impressum', component: LegalNotice },
  { path: 'datenschutz', component: PrivacyPolice },
  { path: 'messenger', component: Messenger, canActivate: [authGuard] },
  { path: '**', redirectTo: 'auth/login' },
];
