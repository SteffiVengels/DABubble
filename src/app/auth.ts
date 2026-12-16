import { Injectable } from '@angular/core';
import { User as AuthUser } from '@supabase/supabase-js';
import { supabaseClient } from './supabase-client';
import { GUEST_EMAIL, GUEST_PASSWORD, WELCOME_CHANNEL_ID } from './app-constants';
import { NewUser } from './shared/interfaces/user';

/**
 * Everything about accounts: sign up, sign in, sign out, password and the user profile row.
 */
@Injectable({
  providedIn: 'root',
})
export class Auth {
  /**
   * Registers a new account with Supabase Auth.
   * @param email - email address of the new account
   * @param password - password of the new account
   * @returns the new auth user, or null on error
   */
  async signUp(email: string, password: string) {
    const result = await supabaseClient.auth.signUp({ email: email, password: password });
    if (result.error) {
      console.error('Error signing up:', result.error);
      return null;
    }
    return result.data.user;
  }

  /**
   * Signs a user in with email and password.
   * @param email - email address
   * @param password - password
   * @returns the signed-in auth user, or null on error
   */
  async signIn(email: string, password: string) {
    const result = await supabaseClient.auth.signInWithPassword({ email: email, password: password });
    if (result.error) {
      console.error('Error signing in:', result.error);
      return null;
    }
    return result.data.user;
  }

  /**
   * Signs in with the shared guest account.
   * @returns the signed-in guest user, or null on error
   */
  async signInAsGuest() {
    return this.signIn(GUEST_EMAIL, GUEST_PASSWORD);
  }

  /**
   * Starts the Google login. The browser is redirected to Google and returns to /messenger afterwards.
   * @returns true if the redirect was started, otherwise false
   */
  async signInWithGoogle() {
    const result = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/messenger' },
    });
    if (result.error) {
      console.error('Error signing in with Google:', result.error);
      return false;
    }
    return true;
  }

  /**
   * Signs the current user out.
   */
  async signOut() {
    const result = await supabaseClient.auth.signOut();
    if (result.error) console.error('Error signing out:', result.error);
  }

  /**
   * Sends an email with a link to reset the password.
   * @param email - email address the link is sent to
   * @returns true if the email was sent, otherwise false
   */
  async sendPasswordResetMail(email: string) {
    const result = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/auth/new-password',
    });
    if (result.error) {
      console.error('Error sending reset mail:', result.error);
      return false;
    }
    return true;
  }

  /**
   * Checks via the email_exists database function whether an email address is already registered.
   * @param email - email address to check
   * @returns true if the address is taken, otherwise false
   */
  async emailExists(email: string) {
    const result = await supabaseClient.rpc('email_exists', { check_email: email });
    if (result.error) console.error('Error checking email:', result.error);
    return result.data === true;
  }

  /**
   * Sets a new password for the signed-in user.
   * @param password - the new password
   * @returns true if the password was changed, otherwise false
   */
  async updatePassword(password: string) {
    const result = await supabaseClient.auth.updateUser({ password: password });
    if (result.error) {
      console.error('Error updating password:', result.error);
      return false;
    }
    return true;
  }

  /**
   * Creates the profile of a new user in the users table and adds them to the welcome channel.
   * @param user - profile data; id must be the auth user's ID
   * @returns the created profile, or null on error
   */
  async addUser(user: NewUser) {
    const result = await supabaseClient.from('users').insert(user).select();
    if (result.error) {
      console.error('Error adding user:', result.error);
      return null;
    }
    await this.joinWelcomeChannel(user.id);
    return result.data[0];
  }

  /**
   * Adds a user as a member of the "Willkommen" channel.
   * @param userId - ID of the user
   */
  private async joinWelcomeChannel(userId: string) {
    const row = { channel_id: WELCOME_CHANNEL_ID, user_id: userId };
    const result = await supabaseClient.from('channel_members').insert(row);
    if (result.error) console.error('Error joining welcome channel:', result.error);
  }

  /**
   * Creates the profile in the users table on the first Google login (name and picture come from Google).
   */
  async ensureGoogleProfile() {
    const result = await supabaseClient.auth.getUser();
    const authUser = result.data.user;
    if (!authUser || !this.isGoogleUser(authUser)) return;
    const profileExists = await this.userProfileExists(authUser.id);
    if (profileExists) return;
    await this.addUser(this.buildGoogleProfile(authUser));
  }

  /**
   * Checks whether the account was signed in with Google.
   * @param authUser - the signed-in auth user
   * @returns true for a Google account
   */
  private isGoogleUser(authUser: AuthUser) {
    const providers: string[] = authUser.app_metadata['providers'] ?? [];
    return providers.includes('google');
  }

  /**
   * Builds the profile data from the details Google sends along.
   * @param authUser - the signed-in auth user
   * @returns the profile data for the users table
   */
  private buildGoogleProfile(authUser: AuthUser): NewUser {
    const meta = authUser.user_metadata;
    return {
      id: authUser.id,
      name: meta['full_name'] ?? meta['name'] ?? authUser.email ?? 'Neuer User',
      email: authUser.email ?? '',
      privacy_policy: true,
      avatar: meta['avatar_url'] ?? meta['picture'] ?? '/img/person.png',
    };
  }

  /**
   * Checks whether there is already a row for this user in the users table.
   * @param userId - ID of the user
   * @returns true if the profile exists
   */
  private async userProfileExists(userId: string) {
    const result = await supabaseClient.from('users').select('id').eq('id', userId).maybeSingle();
    if (result.data) return true;
    return false;
  }
}
