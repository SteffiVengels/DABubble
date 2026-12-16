import { Component, inject, signal } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { Auth } from '../../../../auth';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { emailValidator, normalizeEmail } from '../../../validators/email-validator';

@Component({
  selector: 'app-log-in',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './log-in.html',
  styleUrl: './log-in.scss',
})
export class LogIn {
  auth = inject(Auth);
  router = inject(Router);

  logInForm = new FormGroup({
    email: new FormControl('', [Validators.required, emailValidator]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
  });

  loginError = signal(false);

  /**
   * Signs the user in with the form data and navigates to the messenger on success.
   */
  async onSubmit() {
    if (this.logInForm.invalid) return;
    const email = normalizeEmail(this.logInForm.controls.email.value);
    const password = this.logInForm.controls.password.value ?? '';
    const user = await this.auth.signIn(email, password);
    this.loginError.set(!user);
    if (user) this.router.navigate(['/messenger']);
  }

  /**
   * Signs in with the guest account and navigates to the messenger on success.
   */
  async guestLogin() {
    const user = await this.auth.signInAsGuest();
    this.loginError.set(!user);
    if (user) this.router.navigate(['/messenger']);
  }

  /**
   * Starts the Google login (redirect to Google, then back to the messenger).
   */
  async googleLogin() {
    const started = await this.auth.signInWithGoogle();
    this.loginError.set(!started);
  }
}
