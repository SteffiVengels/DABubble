import { Injectable, computed, inject, signal } from '@angular/core';
import { Supabase } from './supabase';
import { Message } from './shared/interfaces/message';

/**
 * ActiveChat = describes which chat is currently open.
 * Either a channel (with channelId), a direct message (with userId) or a new message.
 */
export type ActiveChat =
  | { type: 'channel'; channelId: number }
  | { type: 'directMessage'; userId: string }
  | { type: 'newMessage' };

/**
 * Holds the state of which chat is open – shared between all components.
 */
@Injectable({
  providedIn: 'root',
})
export class ChatState {
  private supabase = inject(Supabase);

  activeChat = signal<ActiveChat | null>({ type: 'channel', channelId: this.supabase.welcomeChannelId });
  previousChat = signal<ActiveChat | null>(null);
  activeThreadId = signal<number | null>(null);
  highlightMessageId = signal<number | null>(null);
  chatOpen = signal(false);

  activeChatType = computed(() => {
    const chat = this.activeChat();
    if (!chat) return null;
    return chat.type;
  });

  threadParent = computed(() => {
    const threadId = this.activeThreadId();
    if (threadId === null) return null;
    for (const message of this.supabase.messages()) {
      if (message.id === threadId) return message;
    }
    return null;
  });

  threadReplies = computed(() => {
    const threadId = this.activeThreadId();
    if (threadId === null) return [];
    return this.supabase.messages().filter(message => message.parent_id === threadId);
  });

  activeChannel = computed(() => {
    const chat = this.activeChat();
    if (!chat || chat.type !== 'channel') return null;
    return this.supabase.getChannelById(chat.channelId);
  });

  activeDirectMessageUser = computed(() => {
    const chat = this.activeChat();
    if (!chat || chat.type !== 'directMessage') return null;
    return this.supabase.getUserById(chat.userId);
  });

  activeMessages = computed(() => {
    const chat = this.activeChat();
    if (!chat) return [];
    if (chat.type === 'channel') return this.getChannelMessages(chat.channelId);
    if (chat.type === 'directMessage') return this.getDirectMessages(chat.userId);
    return [];
  });

  /**
   * Collects the main messages (no thread replies) of a channel.
   * @param channelId - ID of the channel
   * @returns messages of the channel
   */
  private getChannelMessages(channelId: number) {
    const result: Message[] = [];
    for (const message of this.supabase.messages()) {
      if (message.channel_id === channelId && message.parent_id === null) result.push(message);
    }
    return result;
  }

  /**
   * Collects the main messages (no thread replies) of the direct conversation with a user.
   * @param userId - ID of the conversation partner
   * @returns messages of the conversation, empty if there is no conversation yet
   */
  private getDirectMessages(userId: string) {
    const conversation = this.supabase.findConversation(userId);
    if (!conversation) return [];
    const result: Message[] = [];
    for (const message of this.supabase.messages()) {
      if (message.conversation_id === conversation.id && message.parent_id === null) result.push(message);
    }
    return result;
  }

  /**
   * Opens a channel chat.
   * @param channelId - ID of the channel
   */
  openChannel(channelId: number) {
    this.openChat({ type: 'channel', channelId: channelId });
  }

  /**
   * Opens a direct message with a user.
   * @param userId - ID of the conversation partner
   */
  openDirectMessage(userId: string) {
    this.openChat({ type: 'directMessage', userId: userId });
  }

  /**
   * Opens the "new message" view.
   */
  openNewMessage() {
    this.openChat({ type: 'newMessage' });
  }

  /**
   * Opens the thread of a message.
   * @param messageId - ID of the thread's parent message
   */
  openThread(messageId: number) {
    this.activeThreadId.set(messageId);
  }

  /**
   * Closes the open thread.
   */
  closeThread() {
    this.activeThreadId.set(null);
  }

  /**
   * Opens the chat that contains a message – for a thread reply also the thread.
   * @param message - message whose chat should be opened
   */
  openChatOfMessage(message: Message) {
    if (message.channel_id !== null) this.openChannel(message.channel_id);
    const partnerId = this.getConversationPartnerId(message.conversation_id);
    if (partnerId) this.openDirectMessage(partnerId);
    if (message.parent_id !== null) this.openThread(message.parent_id);
    this.highlightMessageId.set(message.id);
  }

  /**
   * Looks up the conversation partner's ID for a direct conversation.
   * @param conversationId - ID of the conversation
   * @returns partner's ID, otherwise null
   */
  getConversationPartnerId(conversationId: number | null) {
    if (conversationId === null) return null;
    for (const conversation of this.supabase.directConversations()) {
      if (conversation.id !== conversationId) continue;
      if (conversation.user1_id === this.supabase.currentUserId()) return conversation.user2_id;
      return conversation.user1_id;
    }
    return null;
  }

  /**
   * Switches back to the previously open chat.
   */
  goBack() {
    const last = this.previousChat();
    if (!last) return;
    this.openChat(last);
  }

  /**
   * Shows the workspace menu again on mobile/tablet (back button in the header).
   */
  showWorkspace() {
    this.chatOpen.set(false);
    this.closeThread();
  }

  /**
   * Sets the active chat and remembers the previous one.
   * @param chat - the new chat
   */
  private openChat(chat: ActiveChat) {
    this.chatOpen.set(true);
    const current = this.activeChat();
    if (current && this.isSameChat(current, chat)) return;
    this.previousChat.set(current);
    this.activeChat.set(chat);
    this.closeThread();
  }

  /**
   * Checks whether two chats are the same.
   * @param a - first chat
   * @param b - second chat
   * @returns true if equal
   */
  private isSameChat(a: ActiveChat, b: ActiveChat) {
    if (a.type === 'channel' && b.type === 'channel') return a.channelId === b.channelId;
    if (a.type === 'directMessage' && b.type === 'directMessage') return a.userId === b.userId;
    if (a.type === 'newMessage' && b.type === 'newMessage') return true;
    return false;
  }
}
