import { Injectable, effect, inject } from '@angular/core';
import { Supabase } from './supabase';
import { supabaseClient } from './supabase-client';
import { ChatState } from './chat-state';
import { Message } from './shared/interfaces/message';

/**
 * Calculates unread messages per channel / direct message and marks the open chat as read.
 */
@Injectable({
  providedIn: 'root',
})
export class Unread {
  private supabase = inject(Supabase);
  private chatState = inject(ChatState);

  /**
   * Starts the automatic read marking: as soon as a chat is open or a new message arrives there, it counts as read.
   */
  constructor() {
    effect(() => {
      this.markActiveChatAsRead();
    });
  }

  /**
   * Marks the currently visible chat as read up to its newest message.
   */
  private markActiveChatAsRead() {
    const chat = this.chatState.activeChat();
    const messages = this.chatState.activeMessages();
    if (!chat || messages.length === 0) return;
    const isSmallScreen = window.matchMedia('(max-width: 1024px)').matches;
    if (isSmallScreen && !this.chatState.chatOpen()) return;
    const newest = messages[messages.length - 1].created_at;
    if (chat.type === 'channel') this.markAsRead(chat.channelId, null, newest);
    if (chat.type === 'directMessage') this.markAsRead(null, messages[0].conversation_id, newest);
  }

  /**
   * Remembers that a chat was read up to a point in time (only if that is newer than the saved time).
   * @param channelId - ID of the channel, or null for a direct message
   * @param conversationId - ID of the conversation, or null for a channel
   * @param lastReadAt - time of the newest read message
   */
  private async markAsRead(channelId: number | null, conversationId: number | null, lastReadAt: string) {
    const myId = this.supabase.currentUserId();
    if (!myId) return;
    if (this.isAlreadyRead(channelId, conversationId, lastReadAt)) return;
    const row = { user_id: myId, channel_id: channelId, conversation_id: conversationId, last_read_at: lastReadAt };
    const result = await supabaseClient.from('last_reads')
      .upsert(row, { onConflict: 'user_id,channel_id,conversation_id' }).select().single();
    if (result.error) {
      console.error('Error marking as read:', result.error);
      return;
    }
    this.supabase.replaceLastRead(result.data);
  }

  /**
   * Checks whether a chat is already saved as read up to (or after) a point in time.
   * @param channelId - ID of the channel or null
   * @param conversationId - ID of the conversation or null
   * @param lastReadAt - time to compare with
   * @returns true if nothing has to be saved
   */
  private isAlreadyRead(channelId: number | null, conversationId: number | null, lastReadAt: string) {
    const existing = this.supabase.findLastRead(channelId, conversationId);
    if (!existing) return false;
    return new Date(existing.last_read_at) >= new Date(lastReadAt);
  }

  /**
   * Counts the unread messages in a channel.
   * @param channelId - ID of the channel
   * @returns number of unread messages
   */
  unreadInChannel(channelId: number) {
    return this.countUnread(channelId, null);
  }

  /**
   * Counts the unread direct messages from a user.
   * @param userId - ID of the conversation partner
   * @returns number of unread messages
   */
  unreadWithUser(userId: string) {
    const conversation = this.supabase.findConversation(userId);
    if (!conversation) return 0;
    return this.countUnread(null, conversation.id);
  }

  /**
   * Determines up to when a chat was read. If there is no row yet, the time the user was created counts.
   * @param channelId - ID of the channel or null
   * @param conversationId - ID of the conversation or null
   * @returns point in time, otherwise null (not loaded yet)
   */
  private getReadUntil(channelId: number | null, conversationId: number | null) {
    if (!this.supabase.lastReadsLoaded()) return null;
    const read = this.supabase.findLastRead(channelId, conversationId);
    if (read) return new Date(read.last_read_at);
    const me = this.supabase.currentUser();
    if (!me) return null;
    return new Date(me.created_at);
  }

  /**
   * Checks whether a message belongs to a chat.
   * @param message - message to check
   * @param channelId - ID of the channel, or null for a direct message
   * @param conversationId - ID of the conversation, or null for a channel
   * @returns true if the message belongs to the chat
   */
  private belongsToChat(message: Message, channelId: number | null, conversationId: number | null) {
    if (channelId !== null) return message.channel_id === channelId;
    return message.conversation_id === conversationId;
  }

  /**
   * Counts other people's main messages of a chat that were written after the chat was last read.
   * @param channelId - ID of the channel, or null for a direct message
   * @param conversationId - ID of the conversation, or null for a channel
   * @returns number of unread messages
   */
  private countUnread(channelId: number | null, conversationId: number | null) {
    const readUntil = this.getReadUntil(channelId, conversationId);
    if (!readUntil) return 0;
    const myId = this.supabase.currentUserId();
    let count = 0;
    for (const message of this.supabase.messages()) {
      if (!this.belongsToChat(message, channelId, conversationId)) continue;
      if (message.parent_id !== null) continue;
      if (message.sender_id === myId) continue;
      if (new Date(message.created_at) > readUntil) count++;
    }
    return count;
  }
}
