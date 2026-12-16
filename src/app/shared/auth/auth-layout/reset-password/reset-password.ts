import { Component, inject, signal } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { emailValidator, normalizeEmail } from '../../../validators/email-validator';
import { Auth } from '../../../../auth';
import { Toast } from '../../../toast/toast';

@Component({
  selector: 'app-reset-password',
  imports: [RouterLink, ReactiveFormsModule, Toast],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.scss',
})
export class ResetPassword {
  resetPasswordForm = new FormGroup({
    email: new FormControl('', [Validators.required, emailValidator]),
  });

  auth = inject(Auth);
  router = inject(Router);
  mailSent = signal(false);
  emailNotFound = signal(false);

  /**
   * Checks whether the email is registered and then sends the password reset email.
   */
  async onSubmit() {
    if (this.resetPasswordForm.invalid) return;
    const email = normalizeEmail(this.resetPasswordForm.controls.email.value);
    const exists = await this.auth.emailExists(email);
    this.emailNotFound.set(!exists);
    if (!exists) return;
    this.showSuccessAndRedirect();
    this.auth.sendPasswordResetMail(email);
  }

  /**
   * Shows a success message and navigates to the start page.
   */
  showSuccessAndRedirect() {
    this.mailSent.set(true);
    setTimeout(() => this.router.navigate(['/']), 1300);
  }
}
