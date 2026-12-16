import { Injectable, inject } from '@angular/core';
import { supabaseClient } from './supabase-client';
import { Supabase } from './supabase';

/**
 * Changes to the own profile: name and avatar.
 */
@Injectable({
  providedIn: 'root',
})
export class ProfileActions {
  private supabase = inject(Supabase);

  /**
   * Updates a user's name in the users table.
   * @param userId - ID of the user
   * @param name - the new name
   * @returns true if the name was changed, otherwise false
   */
  async updateUserName(userId: string, name: string) {
    const result = await supabaseClient.from('users').update({ name: name }).eq('id', userId);
    if (result.error) {
      console.error('Error updating user name:', result.error);
      return false;
    }
    const user = this.supabase.getUserById(userId);
    if (user) this.supabase.replaceUser({ ...user, name: name });
    return true;
  }

  /**
   * Updates a user's avatar in the users table.
   * @param userId - ID of the user
   * @param avatar - image path of the new avatar
   * @returns true if the avatar was changed, otherwise false
   */
  async updateUserAvatar(userId: string, avatar: string) {
    const result = await supabaseClient.from('users').update({ avatar: avatar }).eq('id', userId);
    if (result.error) {
      console.error('Error updating user avatar:', result.error);
      return false;
    }
    const user = this.supabase.getUserById(userId);
    if (user) this.supabase.replaceUser({ ...user, avatar: avatar });
    return true;
  }
}
