import { Injectable, inject } from '@angular/core';
import { supabaseClient } from './supabase-client';
import { Supabase } from './supabase';

/**
 * Changes to channels: create, rename / describe, leave and add members.
 */
@Injectable({
  providedIn: 'root',
})
export class ChannelActions {
  private supabase = inject(Supabase);

  /**
   * Creates a new channel and adds the members to channel_members.
   * @param name - name of the channel (without #)
   * @param description - description or null
   * @param memberIds - IDs of all members (including the creator)
   * @returns the ID of the new channel, or null on error
   */
  async createChannel(name: string, description: string | null, memberIds: string[]) {
    const channelId = await this.insertChannel(name, description);
    if (channelId === null) return null;
    const membersAdded = await this.insertMembers(channelId, memberIds);
    if (!membersAdded) {
      await supabaseClient.from('channels').delete().eq('id', channelId);
      return null;
    }
    await this.supabase.getChannels();
    return channelId;
  }

  /**
   * Saves a new row in the channels table.
   * @param name - name of the channel
   * @param description - description or null
   * @returns the ID of the new channel, or null on error
   */
  private async insertChannel(name: string, description: string | null) {
    const row = { name: name, description: description, created_by: this.supabase.currentUserId() };
    const result = await supabaseClient.from('channels').insert(row).select('id').single();
    if (result.error) {
      console.error('Error creating channel:', result.error);
      return null;
    }
    const channelId: number = result.data.id;
    return channelId;
  }

  /**
   * Saves one channel_members row per user.
   * @param channelId - ID of the channel
   * @param userIds - IDs of the users
   * @returns true if the rows were saved, otherwise false
   */
  private async insertMembers(channelId: number, userIds: string[]) {
    const rows: { channel_id: number; user_id: string }[] = [];
    for (const userId of userIds) {
      rows.push({ channel_id: channelId, user_id: userId });
    }
    const result = await supabaseClient.from('channel_members').insert(rows);
    if (result.error) {
      console.error('Error adding channel members:', result.error);
      return false;
    }
    return true;
  }

  /**
   * Updates the name and/or description of a channel in the channels table.
   * @param channelId - ID of the channel
   * @param changes - fields to update
   * @returns true if the channel was updated, otherwise false
   */
  async updateChannel(channelId: number, changes: { name?: string; description?: string }) {
    const result = await supabaseClient.from('channels').update(changes).eq('id', channelId);
    if (result.error) {
      console.error('Error updating channel:', result.error);
      return false;
    }
    const channel = this.supabase.getChannelById(channelId);
    if (channel) this.supabase.replaceChannel({ ...channel, ...changes });
    return true;
  }

  /**
   * Removes the signed-in user from a channel (deletes their row in channel_members).
   * @param channelId - ID of the channel
   * @returns true if the user left, otherwise false
   */
  async leaveChannel(channelId: number) {
    const myId = this.supabase.currentUserId();
    if (!myId) return false;
    const result = await supabaseClient.from('channel_members').delete().eq('channel_id', channelId).eq('user_id', myId);
    if (result.error) {
      console.error('Error leaving channel:', result.error);
      return false;
    }
    this.removeMemberLocally(channelId, myId);
    return true;
  }

  /**
   * Removes a user from the member list of a loaded channel.
   * @param channelId - ID of the channel
   * @param userId - ID of the user
   */
  private removeMemberLocally(channelId: number, userId: string) {
    const channel = this.supabase.getChannelById(channelId);
    if (!channel) return;
    const remainingIds: string[] = [];
    for (const id of channel.memberIds) {
      if (id !== userId) remainingIds.push(id);
    }
    this.supabase.replaceChannel({ ...channel, memberIds: remainingIds });
  }

  /**
   * Adds several users as members to a channel (new rows in channel_members).
   * @param channelId - ID of the channel
   * @param userIds - IDs of the users to add
   * @returns true if the users were added, otherwise false
   */
  async addChannelMembers(channelId: number, userIds: string[]) {
    const membersAdded = await this.insertMembers(channelId, userIds);
    if (!membersAdded) return false;
    const channel = this.supabase.getChannelById(channelId);
    if (channel) {
      const newMemberIds = channel.memberIds.concat(userIds);
      this.supabase.replaceChannel({ ...channel, memberIds: newMemberIds });
    }
    return true;
  }
}
