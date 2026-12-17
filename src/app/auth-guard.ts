import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { supabaseClient } from './supabase-client';

/**
 * Lets the route open only for signed-in users, everyone else is sent to the login page.
 * @returns true if a user is signed in, otherwise a redirect to the login page
 */
export const authGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const result = await supabaseClient.auth.getSession();
  if (result.data.session) return true;
  return router.createUrlTree(['/auth/login']);
};

/**
 * Lets the route open only for signed-out users, signed-in users are sent to the messenger.
 * @returns true if nobody is signed in, otherwise a redirect to the messenger
 */
export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const result = await supabaseClient.auth.getSession();
  if (!result.data.session) return true;
  return router.createUrlTree(['/messenger']);
};
