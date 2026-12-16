import { Injectable, inject } from '@angular/core';
import { supabaseClient } from './supabase-client';
import { Supabase } from './supabase';

/**
 * Changes to messages: send, edit and start a direct conversation.
 */
@Injectable({
  providedIn: 'root',
})
export class MessageActions {
  private supabase = inject(Supabase);

  /**
   * Finds the direct conversation between the signed-in user and another user; creates it if none exists yet.
   * @param otherUserId - ID of the conversation partner
   * @returns the ID of the conversation, or null on error
   */
  async getOrCreateConversation(otherUserId: string) {
    const myId = this.supabase.currentUserId();
    if (!myId) return null;
    const existing = this.supabase.findConversation(otherUserId);
    if (existing) return existing.id;
    return this.createConversation(myId, otherUserId);
  }

  /**
   * Saves a new direct conversation and reloads the list of conversations.
   * @param myId - ID of the signed-in user
   * @param otherUserId - ID of the conversation partner
   * @returns the ID of the new conversation, or null on error
   */
  private async createConversation(myId: string, otherUserId: string) {
    const row = { user1_id: myId, user2_id: otherUserId };
    const result = await supabaseClient.from('direct_conversations').insert(row).select('id').single();
    if (result.error) {
      console.error('Error creating conversation:', result.error);
      return null;
    }
    await this.supabase.getConversations();
    const conversationId: number = result.data.id;
    return conversationId;
  }

  /**
   * Saves a new message to the messages table (in a channel, a direct conversation or a thread).
   * @param content - message text
   * @param channelId - ID of the channel, or null for a direct message
   * @param conversationId - ID of the conversation, or null for a channel message
   * @param parentId - ID of the thread's parent message, or null for a normal message
   * @returns true if the message was saved, otherwise false
   */
  async addMessage(content: string, channelId: number | null, conversationId: number | null, parentId: number | null = null) {
    const myId = this.supabase.currentUserId();
    if (!myId) return false;
    const row = { content: content, sender_id: myId, channel_id: channelId, conversation_id: conversationId, parent_id: parentId };
    const result = await supabaseClient.from('messages').insert(row);
    if (result.error) {
      console.error('Error sending message:', result.error);
      return false;
    }
    await this.supabase.getMessages();
    return true;
  }

  /**
   * Updates the text of a message in the messages table.
   * @param messageId - ID of the message
   * @param content - the new message text
   * @returns true if the message was changed, otherwise false
   */
  async updateMessage(messageId: number, content: string) {
    const result = await supabaseClient.from('messages').update({ content: content }).eq('id', messageId);
    if (result.error) {
      console.error('Error updating message:', result.error);
      return false;
    }
    for (const message of this.supabase.messages()) {
      if (message.id === messageId) this.supabase.replaceMessage({ ...message, content: content });
    }
    return true;
  }
}
