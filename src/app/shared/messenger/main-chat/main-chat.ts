import { Component, computed, inject, output, signal } from '@angular/core';
import { Supabase } from '../../../supabase';
import { MessageActions } from '../../../message-actions';
import { ChatState } from '../../../chat-state';
import { User } from '../../interfaces/user';
import { ChannelHeader } from '../chat/channel-header/channel-header';
import { DmHeader } from '../chat/dm-header/dm-header';
import { MessageList } from '../chat/message-list/message-list';
import { MessageInput } from '../chat/message-input/message-input';
import { NmHeader } from '../chat/nm-header/nm-header';
import { Recipient } from '../../interfaces/recipient';

/**
 * Main area of the messenger: assembles header, message list and input field for a channel or a direct message.
 * Profile clicks are reported to the messenger via (showProfile), where the profile dialogs live.
 */
@Component({
  selector: 'app-main-chat',
  imports: [ChannelHeader, DmHeader, MessageList, MessageInput, NmHeader],
  templateUrl: './main-chat.html',
  styleUrl: './main-chat.scss',
})
export class MainChat {
  supabase = inject(Supabase);
  messageActions = inject(MessageActions);
  chatState = inject(ChatState);

  showProfile = output<User>();
  newMessageRecipient = signal<Recipient | null>(null);

  directMessageMentionIds = computed(() => {
    const user = this.chatState.activeDirectMessageUser();
    if (!user) return [];
    return this.getDirectMessageUserIds(user.id);
  });

  newMessageMentionIds = computed(() => {
    const recipient = this.newMessageRecipient();
    if (!recipient) return null;
    if (recipient.type === 'channel') return recipient.channel.memberIds;
    return this.getDirectMessageUserIds(recipient.user.id);
  });

  /**
   * Collects the two people of a direct message: the signed-in user and the conversation partner.
   * @param userId - ID of the conversation partner
   * @returns list of user IDs
   */
  getDirectMessageUserIds(userId: string) {
    const myId = this.supabase.currentUserId();
    if (!myId) return [userId];
    return [myId, userId];
  }

  /**
   * Sends a text to the active channel (passed to <app-message-input>).
   * Arrow function (=>) so that "this" still points to MainChat when MessageInput calls the function.
   * @param text - message text
   * @returns true if saved
   */
  sendChannelMessage = async (text: string) => {
    const channel = this.chatState.activeChannel();
    if (!channel) return false;
    return this.messageActions.addMessage(text, channel.id, null);
  };

  /**
   * Sends a text as a direct message; creates the conversation if none exists yet (passed to <app-message-input>).
   * @param text - message text
   * @returns true if saved
   */
  sendDirectMessage = async (text: string) => {
    const user = this.chatState.activeDirectMessageUser();
    if (!user) return false;
    return this.sendToUser(text, user.id);
  };

  /**
   * Sends a new message to the selected recipient and then opens its chat.
   * @param text - message text
   * @returns true if saved
   */
  sendNewMessage = async (text: string) => {
    const recipient = this.newMessageRecipient();
    if (!recipient) return false;
    if (recipient.type === 'channel') return this.sendNewChannelMessage(text, recipient.channel.id);
    return this.sendNewDirectMessage(text, recipient.user.id);
  };

  /**
   * Sends the new message to a channel and then opens that channel.
   * @param text - message text
   * @param channelId - ID of the channel
   * @returns true if saved
   */
  async sendNewChannelMessage(text: string, channelId: number) {
    const success = await this.messageActions.addMessage(text, channelId, null);
    if (success) {
      this.newMessageRecipient.set(null);
      this.chatState.openChannel(channelId);
    }
    return success;
  }

  /**
   * Sends the new message to a user and then opens the direct message.
   * @param text - message text
   * @param userId - ID of the conversation partner
   * @returns true if saved
   */
  async sendNewDirectMessage(text: string, userId: string) {
    const success = await this.sendToUser(text, userId);
    if (success) {
      this.newMessageRecipient.set(null);
      this.chatState.openDirectMessage(userId);
    }
    return success;
  }

  /**
   * Sends a direct message to a user; creates the conversation if none exists yet.
   * @param text - message text
   * @param userId - ID of the conversation partner
   * @returns true if saved
   */
  async sendToUser(text: string, userId: string) {
    const conversationId = await this.messageActions.getOrCreateConversation(userId);
    if (!conversationId) return false;
    return this.messageActions.addMessage(text, null, conversationId);
  }

  /**
   * Looks up the name for a user ID (for the text in an empty channel).
   * @param userId - ID of the user to look up
   * @returns the user's name, otherwise 'Unbekannt'
   */
  getUserName(userId: string) {
    return this.supabase.getUserName(userId);
  }
}
