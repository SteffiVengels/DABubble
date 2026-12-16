import { Injectable, signal } from '@angular/core';

/**
 * Shared state of all messages in ONE message list (which menu / picker is currently open).
 *
 * No providedIn: 'root' → every MessageList gets its own instance via "providers",
 * so the main chat and the thread don't interfere with each other.
 */
@Injectable()
export class MessageListState {
  openOptionsId = signal<number | null>(null);

  reactionPickerId = signal<number | null>(null);

  reactionPickerBelow = signal(false);

  reactionPickerSource = signal<'bar' | 'reactions'>('bar');

  editMessageId = signal<number | null>(null);

  editEmojiPickerOpen = signal(false);

  /**
   * Checks whether the reaction picker of a message is open at a specific place.
   * @param messageId - ID of the message
   * @param source - 'bar' or 'reactions'
   * @returns true if open
   */
  isReactionPickerOpen(messageId: number, source: 'bar' | 'reactions'): boolean {
    return this.reactionPickerId() === messageId && this.reactionPickerSource() === source;
  }

  /**
   * Closes all open menus and pickers of the list (on a click anywhere in the document).
   */
  closeAll() {
    this.openOptionsId.set(null);
    this.editEmojiPickerOpen.set(false);
    this.reactionPickerId.set(null);
  }
}
