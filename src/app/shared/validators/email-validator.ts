import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * emailPattern = rule for a valid email:
 * any characters without spaces and without @ before the @, exactly one @,
 * then domain parts without spaces, separated by single dots, ending with a TLD of at least 2 letters.
 */
const emailPattern = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-zA-Z]{2,}$/;

/**
 * Prepares an email: trims spaces and converts everything to lower case.
 * @param email - entered email
 * @returns cleaned email
 */
export function normalizeEmail(email: string | null | undefined) {
  if (!email) return '';
  return email.trim().toLowerCase();
}

/**
 * Validator for email fields: checks the cleaned email against emailPattern (empty fields are checked by Validators.required).
 * @param control - form control
 * @returns null if valid, otherwise { email: true }
 */
export function emailValidator(control: AbstractControl): ValidationErrors | null {
  const email = normalizeEmail(control.value);
  if (!email) return null;
  if (emailPattern.test(email)) return null;
  return { email: true };
}
