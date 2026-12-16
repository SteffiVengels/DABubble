import { Injectable, inject, signal } from '@angular/core';
import { Supabase } from './supabase';
import { ChatState } from './chat-state';
import { Message } from './shared/interfaces/message';
import { MessageNotice } from './shared/interfaces/message-notice';

/**
 * Shows a short toast when someone else writes a new message in one of my chats.
 */
@Injectable({
  providedIn: 'root',
})
export class MessageToast {
  private supabase = inject(Supabase);
  private chatState = inject(ChatState);

  notice = signal<MessageNotice | null>(null);
  leaving = signal(false);
  private lastMessage: Message | null = null;
  private hideTimer = 0;
  private removeTimer = 0;
  private showDuration = 3000;
  private slideOutDuration = 300;

  /**
   * Checks a newly arrived message and shows a toast for it if it is relevant.
   * @param message - the new message from Realtime
   */
  async onNewMessage(message: Message) {
    const notify = await this.shouldNotify(message);
    if (!notify) return;
    this.lastMessage = message;
    this.show(this.buildNotice(message));
  }

  /**
   * Opens the chat (and for a thread reply also the thread) of the message shown in the toast.
   */
  openChat() {
    if (!this.lastMessage) return;
    this.chatState.openChatOfMessage(this.lastMessage);
    this.hide();
  }

  /**
   * Decides whether a new message gets a toast: only other people's messages
   * from my chats that are not open right now.
   * @param message - the new message
   * @returns true if a toast should be shown
   */
  private async shouldNotify(message: Message) {
    if (message.sender_id === this.supabase.currentUserId()) return false;
    if (message.conversation_id !== null) await this.loadConversation(message.conversation_id);
    if (this.isInOpenChat(message)) return false;
    return this.isInMyChats(message);
  }

  /**
   * Reloads the direct conversations if the conversation of a message is not known yet
   * (happens when someone writes to me for the very first time).
   * @param conversationId - ID of the conversation
   */
  private async loadConversation(conversationId: number) {
    if (this.findConversationById(conversationId)) return;
    await this.supabase.getConversations();
  }

  /**
   * Checks whether a message is visible right now: a thread reply in the open thread,
   * or a main message in the open chat.
   * @param message - message to check
   * @returns true if the message is in the open chat or thread
   */
  private isInOpenChat(message: Message) {
    if (message.parent_id !== null) return this.chatState.activeThreadId() === message.parent_id;
    const chat = this.chatState.activeChat();
    if (!chat) return false;
    if (chat.type === 'channel') return chat.channelId === message.channel_id;
    if (chat.type !== 'directMessage') return false;
    const conversation = this.supabase.findConversation(chat.userId);
    if (!conversation) return false;
    return conversation.id === message.conversation_id;
  }

  /**
   * Checks whether a message was written in one of my channels or direct conversations.
   * @param message - message to check
   * @returns true if the message is in one of my chats
   */
  private isInMyChats(message: Message) {
    if (message.channel_id !== null) return this.isMyChannel(message.channel_id);
    return this.isMyConversation(message.conversation_id);
  }

  /**
   * Checks whether I am a member of a channel.
   * @param channelId - ID of the channel
   * @returns true if I am a member
   */
  private isMyChannel(channelId: number) {
    const channel = this.supabase.getChannelById(channelId);
    const myId = this.supabase.currentUserId();
    if (!channel || !myId) return false;
    return channel.memberIds.includes(myId);
  }

  /**
   * Checks whether I take part in a direct conversation.
   * @param conversationId - ID of the conversation
   * @returns true if I am one of the two people
   */
  private isMyConversation(conversationId: number | null) {
    const conversation = this.findConversationById(conversationId);
    if (!conversation) return false;
    const myId = this.supabase.currentUserId();
    return conversation.user1_id === myId || conversation.user2_id === myId;
  }

  /**
   * Looks up a direct conversation by its ID in the loaded list.
   * @param conversationId - ID of the conversation
   * @returns the conversation, otherwise undefined
   */
  private findConversationById(conversationId: number | null) {
    for (const conversation of this.supabase.directConversations()) {
      if (conversation.id === conversationId) return conversation;
    }
    return undefined;
  }

  /**
   * Collects what the toast shows: name and avatar of the sender and where the message was written.
   * @param message - the new message
   * @returns data for the toast
   */
  private buildNotice(message: Message): MessageNotice {
    const sender = this.supabase.getUserById(message.sender_id);
    let avatar = '';
    if (sender) avatar = sender.avatar;
    return {
      name: this.supabase.getUserName(message.sender_id),
      avatar: avatar,
      place: this.buildPlace(message),
    };
  }

  /**
   * Builds the line that says where the message was written.
   * @param message - the new message
   * @returns e.g. "in #Design", "Thread-Antwort in #Design" or "Direktnachricht"
   */
  private buildPlace(message: Message) {
    const isReply = message.parent_id !== null;
    if (message.channel_id === null && isReply) return 'Thread-Antwort im Direktchat';
    if (message.channel_id === null) return 'Direktnachricht';
    const channel = this.supabase.getChannelById(message.channel_id);
    let channelName = '';
    if (channel) channelName = '#' + channel.name;
    if (isReply) return 'Thread-Antwort in ' + channelName;
    return 'in ' + channelName;
  }

  /**
   * Shows the toast and hides it again after a few seconds. A newer message replaces the old toast.
   * @param notice - data to show
   */
  private show(notice: MessageNotice) {
    window.clearTimeout(this.hideTimer);
    window.clearTimeout(this.removeTimer);
    this.leaving.set(false);
    this.notice.set(notice);
    this.hideTimer = window.setTimeout(() => this.hide(), this.showDuration);
  }

  /**
   * Lets the toast fly out to the right and removes it once the animation is over.
   */
  private hide() {
    window.clearTimeout(this.hideTimer);
    this.leaving.set(true);
    this.removeTimer = window.setTimeout(() => this.notice.set(null), this.slideOutDuration);
  }
}
