import { Component, computed, inject, output } from '@angular/core';
import { Supabase } from '../../../supabase';
import { MessageActions } from '../../../message-actions';
import { ChatState } from '../../../chat-state';
import { User } from '../../interfaces/user';
import { MessageItem } from '../chat/message-item/message-item';
import { MessageList } from '../chat/message-list/message-list';
import { MessageListState } from '../chat/message-list/message-list-state';
import { MessageInput } from '../chat/message-input/message-input';

@Component({
  selector: 'app-threads',
  imports: [MessageItem, MessageList, MessageInput],
  providers: [MessageListState],
  templateUrl: './threads.html',
  styleUrl: './threads.scss',
  host: { '(document:click)': 'state.closeAll()' },
})
export class Threads {
  supabase = inject(Supabase);
  messageActions = inject(MessageActions);
  chatState = inject(ChatState);
  state = inject(MessageListState);

  showProfile = output<User>();

  mentionUserIds = computed(() => {
    const parent = this.chatState.threadParent();
    if (!parent) return [];
    if (parent.channel_id !== null) return this.getChannelMemberIds(parent.channel_id);
    return this.getConversationUserIds(parent.conversation_id);
  });

  /**
   * Collects the members of the channel the thread belongs to.
   * @param channelId - ID of the channel
   * @returns list of user IDs
   */
  getChannelMemberIds(channelId: number) {
    const channel = this.supabase.getChannelById(channelId);
    if (!channel) return [];
    return channel.memberIds;
  }

  /**
   * Collects the two people of the direct conversation the thread belongs to.
   * @param conversationId - ID of the direct conversation
   * @returns list of user IDs
   */
  getConversationUserIds(conversationId: number | null) {
    for (const conversation of this.supabase.directConversations()) {
      if (conversation.id === conversationId) return [conversation.user1_id, conversation.user2_id];
    }
    return [];
  }

  /**
   * Sends a reply to the open thread (passed to <app-message-input>).
   * @param text - message text
   * @returns true if saved
   */
  sendReply = async (text: string): Promise<boolean> => {
    const parent = this.chatState.threadParent();
    if (!parent) return false;
    return this.messageActions.addMessage(text, parent.channel_id, parent.conversation_id, parent.id);
  };
}
