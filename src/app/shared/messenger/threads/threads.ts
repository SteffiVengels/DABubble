import { Component, inject, output } from '@angular/core';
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
