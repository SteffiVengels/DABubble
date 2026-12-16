import { Component, computed, inject, input, signal } from '@angular/core';
import { Supabase } from '../../../supabase';
import { ChatState } from '../../../chat-state';
import { Search } from '../../../search';
import { Channel } from '../../interfaces/channel';
import { User } from '../../interfaces/user';
import { Message } from '../../interfaces/message';
import { StatusDot } from '../status-dot/status-dot';

/**
 * Search field with result list (channels, people, messages) – in the header and in the mobile workspace menu.
 */
@Component({
  selector: 'app-search-bar',
  imports: [StatusDot],
  templateUrl: './search-bar.html',
  styleUrl: './search-bar.scss',
  host: {
    '(document:click)': 'searchOpen.set(false)',
    '(click)': '$event.stopPropagation()',
  },
})
export class SearchBar {
  supabase = inject(Supabase);
  chatState = inject(ChatState);
  search = inject(Search);

  placeholder = input('');
  inputId = input.required<string>();

  searchTerm = signal('');
  searchOpen = signal(false);

  foundChannels = computed(() => {
    const term = this.searchTerm().trim();
    if (term.startsWith('#')) return this.search.findChannels(term.slice(1));
    if (term.startsWith('@')) return [];
    return this.search.findChannels(term);
  });

  foundUsers = computed(() => {
    const term = this.searchTerm().trim();
    if (term.startsWith('@')) return this.search.findUsers(term.slice(1));
    if (term.startsWith('#')) return [];
    return this.search.findUsers(term);
  });

  foundMessages = computed(() => {
    const term = this.searchTerm().trim();
    if (term.startsWith('#') || term.startsWith('@')) return [];
    return this.search.findMessages(term);
  });

  hasResults = computed(() => {
    if (this.foundChannels().length > 0) return true;
    if (this.foundUsers().length > 0) return true;
    return this.foundMessages().length > 0;
  });

  /**
   * Stores the search text from the header and opens the results.
   * @param event - input event from the search field
   */
  onSearch(event: Event) {
    const inputField = event.target as HTMLInputElement;
    this.searchTerm.set(inputField.value);
    this.searchOpen.set(true);
  }

  /**
   * Clears the search field and closes the results.
   */
  clearSearch() {
    this.searchTerm.set('');
    this.searchOpen.set(false);
  }

  /**
   * Opens a found channel.
   * @param channel - clicked channel
   */
  openSearchChannel(channel: Channel) {
    this.chatState.openChannel(channel.id);
    this.clearSearch();
  }

  /**
   * Opens the direct message with a found user.
   * @param user - clicked user
   */
  openSearchUser(user: User) {
    this.chatState.openDirectMessage(user.id);
    this.clearSearch();
  }

  /**
   * Opens the chat (and thread, if any) of a found message.
   * @param message - clicked message
   */
  openSearchMessage(message: Message) {
    this.chatState.openChatOfMessage(message);
    this.clearSearch();
  }

  /**
   * Returns the name of a message's chat (#channel or @person).
   * @param message - message
   * @returns name of the chat
   */
  getChatName(message: Message) {
    if (message.channel_id !== null) {
      const channel = this.supabase.getChannelById(message.channel_id);
      if (!channel) return '#Unbekannt';
      return '#' + channel.name;
    }
    const partnerId = this.chatState.getConversationPartnerId(message.conversation_id);
    if (!partnerId) return '@Unbekannt';
    return '@' + this.getUserName(partnerId);
  }

  /**
   * Looks up the name for a user ID.
   * @param userId - ID of the user
   * @returns the user's name, otherwise 'Unbekannt'
   */
  getUserName(userId: string) {
    return this.supabase.getUserName(userId);
  }
}
