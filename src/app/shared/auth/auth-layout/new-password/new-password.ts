import { Component, inject, signal } from '@angular/core';
import { Auth } from '../../../../auth';
import { FormGroup, FormControl, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Toast } from '../../../toast/toast';

@Component({
  selector: 'app-new-password',
  imports: [RouterLink, ReactiveFormsModule, Toast],
  templateUrl: './new-password.html',
  styleUrl: './new-password.scss',
})
export class NewPassword {
  auth = inject(Auth);
  router = inject(Router);
  passwordsMismatch = signal(false);
  passwordChanged = signal(false);

  newPasswordForm = new FormGroup({
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirmPassword: new FormControl('', [Validators.required]),
  });

  /**
   * Checks that both passwords match and then saves the new password.
   */
  async onSubmit() {
    const password = this.newPasswordForm.controls.password.value ?? '';
    const confirmPassword = this.newPasswordForm.controls.confirmPassword.value ?? '';
    this.passwordsMismatch.set(password !== confirmPassword);
    if (this.newPasswordForm.invalid || this.passwordsMismatch()) return;
    const success = await this.auth.updatePassword(password);
    if (success) await this.finishReset();
  }

  /**
   * Signs the user out, shows a success message and navigates to the login page.
   */
  async finishReset() {
    await this.auth.signOut();
    this.passwordChanged.set(true);
    setTimeout(() => this.router.navigate(['/auth/login']), 1300);
  }
}
