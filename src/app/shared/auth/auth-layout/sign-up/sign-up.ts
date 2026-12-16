import { Component, inject, signal } from '@angular/core';
import { FormsModule, FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { Auth } from '../../../../auth';
import { NewUser } from '../../../interfaces/user';
import { ChooseAvatar } from './choose-avatar/choose-avatar';
import { Toast } from '../../../toast/toast';
import { emailValidator, normalizeEmail } from '../../../validators/email-validator';

/**
 * Sign-up page: step 1 form with name, email and password, step 2 avatar selection.
 */
@Component({
  selector: 'app-sign-up',
  imports: [FormsModule, RouterLink, ChooseAvatar, ReactiveFormsModule, Toast],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.scss',
})
export class SignUp {
  auth = inject(Auth);
  router = inject(Router);

  step = signal<'form' | 'avatar'>('form');
  accountCreated = signal(false);
  emailTaken = signal(false);
  signUpFailed = signal(false);

  signUpForm = new FormGroup({
    name: new FormControl('', [Validators.required]),
    email: new FormControl('', [Validators.required, emailValidator]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    privacyPolicy: new FormControl(false, [Validators.requiredTrue]),
  });

  /**
   * Validates the form and checks that the email is still available, then switches to avatar selection.
   */
  async goToAvatar() {
    if (this.signUpForm.invalid) return;
    const email = normalizeEmail(this.signUpForm.controls.email.value);
    const taken = await this.auth.emailExists(email);
    this.emailTaken.set(taken);
    if (!taken) this.step.set('avatar');
  }

  /**
   * Switches from avatar selection back to the form.
   */
  goBackToForm() {
    this.step.set('form');
  }

  /**
   * Registers the account and then creates the profile with the chosen avatar.
   * @param avatar - path to the selected avatar image
   */
  async createAccount(avatar: string) {
    const email = normalizeEmail(this.signUpForm.controls.email.value);
    const password = this.signUpForm.controls.password.value ?? '';
    const authUser = await this.auth.signUp(email, password);
    if (!authUser) {
      this.showSignUpError();
      return;
    }
    const newUser = await this.auth.addUser(this.buildNewUser(authUser.id, email, avatar));
    if (newUser) await this.finishSignUp();
  }

  /**
   * Builds the profile data of the new user from the form.
   * @param id - ID of the new auth user
   * @param email - cleaned email address
   * @param avatar - path to the selected avatar image
   * @returns the profile data for the users table
   */
  buildNewUser(id: string, email: string, avatar: string): NewUser {
    return {
      id: id,
      name: this.signUpForm.controls.name.value ?? '',
      email: email,
      privacy_policy: this.signUpForm.controls.privacyPolicy.value ?? false,
      avatar: avatar,
    };
  }

  /**
   * Signs the new user out, shows a success message and navigates to the start page.
   */
  async finishSignUp() {
    await this.auth.signOut();
    this.accountCreated.set(true);
    setTimeout(() => this.router.navigate(['/']), 1300);
  }

  /**
   * Shows an error message and returns to the form.
   */
  showSignUpError() {
    this.signUpFailed.set(true);
    this.step.set('form');
  }
}
