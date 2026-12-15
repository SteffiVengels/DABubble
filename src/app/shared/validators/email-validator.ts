import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * emailPattern = Regel für eine gültige E-Mail:
 * vor dem @ beliebige Zeichen ohne Leerzeichen und ohne @, genau ein @,
 * danach Domain-Teile ohne Leerzeichen, getrennt durch einzelne Punkte, am Ende eine Endung mit mind. 2 Buchstaben.
 */
const emailPattern = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-zA-Z]{2,}$/;

/**
 * Bereitet eine E-Mail vor: Leerzeichen am Rand weg und alles klein geschrieben.
 * Prepares an email: trims spaces and converts everything to lower case.
 * @param email - eingegebene E-Mail / entered email
 * @returns bereinigte E-Mail / cleaned email
 */
export function normalizeEmail(email: string | null | undefined) {
  /** gib zurück: E-Mail ohne Leerzeichen am Rand, in Kleinbuchstaben (wenn leer, dann '') */
  return (email ?? '').trim().toLowerCase();
}

/**
 * Validator für E-Mail-Felder: prüft die bereinigte E-Mail gegen emailPattern (leere Felder prüft Validators.required).
 * Validator for email fields: checks the cleaned email against emailPattern (empty fields are checked by Validators.required).
 * @param control - Formularfeld / form control
 * @returns null wenn gültig, sonst { email: true } / null if valid, otherwise { email: true }
 */
export function emailValidator(control: AbstractControl): ValidationErrors | null {
  /** email = bereinigter Wert aus dem Feld */
  const email = normalizeEmail(control.value);
  /** wenn (Feld leer) dann gib null zurück (darum kümmert sich Validators.required) */
  if (!email) return null;
  /** gib zurück: wenn (E-Mail passt zur Regel) dann null, sonst Fehler 'email' */
  return emailPattern.test(email) ? null : { email: true };
}
