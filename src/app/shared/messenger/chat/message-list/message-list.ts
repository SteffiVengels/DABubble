import { Component, inject, input, output } from '@angular/core';
import { Message } from '../../../interfaces/message';
import { User } from '../../../interfaces/user';
import { MessageItem } from '../message-item/message-item';
import { MessageListState } from './message-list-state';

/**
 * Scrollable list of messages with date separators.
 * Which messages are shown comes in as an input (main chat: activeMessages, thread: replies).
 * If the list is empty, the content placed between <app-message-list> and </app-message-list> is shown.
 */
@Component({
  selector: 'app-message-list',
  imports: [MessageItem],
  providers: [MessageListState],
  templateUrl: './message-list.html',
  styleUrl: './message-list.scss',
  host: { '(document:click)': 'state.closeAll()' },
})
export class MessageList {
  messages = input.required<Message[]>();

  showProfile = output<User>();

  state = inject(MessageListState);

  /**
   * previousDate = date the first message is compared with (thread: date of the parent message), default: null.
   * With null (main chat) the first message always gets a separator.
   */
  previousDate = input<string | Date | null>(null);

  /**
   * Returns true if a date separator should be shown before this message.
   * @param index - position of the message
   * @returns true on a new day
   */
  isNewDay(index: number) {
    const messages = this.messages();
    const current = new Date(messages[index].created_at).toDateString();
    if (index > 0) {
      const previous = new Date(messages[index - 1].created_at).toDateString();
      return current !== previous;
    }
    const previousDate = this.previousDate();
    if (previousDate === null) return true;
    const previous = new Date(previousDate).toDateString();
    return current !== previous;
  }

  /**
   * Returns "Heute", "Gestern" or e.g. "Montag, 23. November".
   * @param date - message timestamp
   * @returns label text
   */
  getDateLabel(date: string | Date) {
    const oneDayInMs = 24 * 60 * 60 * 1000;
    const day = new Date(date).toDateString();
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - oneDayInMs).toDateString();
    if (day === today) return 'Heute';
    if (day === yesterday) return 'Gestern';
    return new Date(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  }
}
