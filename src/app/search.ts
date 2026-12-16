import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';
import { Channel } from './shared/interfaces/channel';
import { User } from './shared/interfaces/user';
import { Message } from './shared/interfaces/message';

/**
 * Searches the loaded channels, users and messages – used by the header search, new message and @-mentions.
 */
@Injectable({
  providedIn: 'root',
})
export class Search {
  private supabase = inject(Supabase);

  /**
   * Prepares a search text: trims spaces and converts everything to lower case.
   * @param term - entered search text
   * @returns prepared search text
   */
  private normalize(term: string) {
    return term.trim().toLowerCase();
  }

  /**
   * Checks whether a text contains the search text (case-insensitive).
   * @param text - text to search in
   * @param search - prepared search text
   * @returns true if the search text was found
   */
  private contains(text: string, search: string) {
    return text.toLowerCase().includes(search);
  }

  /**
   * Finds own channels whose name contains the search text.
   * @param term - search text
   * @returns matching channels
   */
  findChannels(term: string) {
    const search = this.normalize(term);
    const result: Channel[] = [];
    for (const channel of this.supabase.myChannels()) {
      if (this.contains(channel.name, search)) result.push(channel);
    }
    return result;
  }

  /**
   * Finds users whose name or email contains the search text.
   * @param term - search text
   * @returns matching users
   */
  findUsers(term: string) {
    const search = this.normalize(term);
    const result: User[] = [];
    for (const user of this.supabase.directMessageUsers()) {
      if (this.contains(user.name, search) || this.contains(user.email, search)) result.push(user);
    }
    return result;
  }

  /**
   * Finds messages from own channels and direct messages whose text contains the search text.
   * @param term - search text
   * @returns matching messages, newest first
   */
  findMessages(term: string) {
    const search = this.normalize(term);
    if (search.length < 2) return [];
    const result: Message[] = [];
    for (const message of this.supabase.messages()) {
      if (this.contains(message.content, search) && this.isMessageVisible(message)) result.push(message);
    }
    return result.reverse();
  }

  /**
   * Checks whether a message may appear in the search: direct messages always, channel messages only from own channels.
   * @param message - message to check
   * @returns true if the message is visible
   */
  private isMessageVisible(message: Message) {
    if (message.channel_id === null) return true;
    for (const channel of this.supabase.myChannels()) {
      if (channel.id === message.channel_id) return true;
    }
    return false;
  }

  /**
   * Checks whether a channel with this name already exists (case-insensitive).
   * @param name - desired channel name
   * @param exceptChannelId - ID of the channel to ignore (its own when renaming), default: null
   * @returns true if the name is taken
   */
  isChannelNameTaken(name: string, exceptChannelId: number | null = null) {
    const search = this.normalize(name);
    for (const channel of this.supabase.channels()) {
      if (channel.id === exceptChannelId) continue;
      if (channel.name.toLowerCase() === search) return true;
    }
    return false;
  }
}
