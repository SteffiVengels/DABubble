import { Component, computed, inject, model, signal } from '@angular/core';
import { Supabase } from '../../../../supabase';
import { Search } from '../../../../search';
import { Channel } from '../../../interfaces/channel';
import { User } from '../../../interfaces/user';
import { Recipient } from '../../../interfaces/recipient';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Header of "new message": search and select a recipient via #channel, @person or email.
 */
@Component({
  selector: 'app-nm-header',
  imports: [StatusDot],
  templateUrl: './nm-header.html',
  styleUrl: './nm-header.scss',
})
export class NmHeader {
  supabase = inject(Supabase);
  search = inject(Search);

  recipient = model<Recipient | null>(null);

  searchTerm = signal('');

  foundChannels = computed(() => {
    const term = this.searchTerm().trim();
    if (!term.startsWith('#')) return [];
    return this.search.findChannels(term.slice(1));
  });

  foundUsers = computed(() => {
    const term = this.searchTerm().trim();
    if (term.startsWith('@')) return this.search.findUsers(term.slice(1));
    if (!term || term.startsWith('#')) return [];
    return this.search.findUsers(term);
  });

  /**
   * Stores the text from the "to" field.
   * @param event - input event from the field
   */
  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  /**
   * Selects a channel as recipient.
   * @param channel - clicked channel
   */
  selectChannel(channel: Channel) {
    this.recipient.set({ type: 'channel', channel });
    this.searchTerm.set('');
  }

  /**
   * Selects a user as recipient.
   * @param user - clicked user
   */
  selectUser(user: User) {
    this.recipient.set({ type: 'user', user });
    this.searchTerm.set('');
  }

  /**
   * Removes the selected recipient again.
   */
  removeRecipient() {
    this.recipient.set(null);
  }
}
