import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';
import { User } from './shared/interfaces/user';
import { Channel } from './shared/interfaces/channel';
import { MessagePart } from './shared/interfaces/message-part';

/**
 * Splits a message text into plain text and mentions (@name of a user / #name of an own channel).
 */
@Injectable({
  providedIn: 'root',
})
export class MentionParser {
  private supabase = inject(Supabase);

  /**
   * Splits a text into parts: mentions and the plain text between them.
   * @param content - whole message text
   * @returns the parts in reading order
   */
  splitIntoParts(content: string) {
    const parts: MessagePart[] = [];
    let index = 0;
    while (index < content.length) {
      const part = this.getPartAt(content, index);
      parts.push(part);
      index = index + part.text.length;
    }
    return parts;
  }

  /**
   * Returns the part that starts at a position: a mention, or plain text up to the next mention.
   * @param content - whole message text
   * @param index - start position
   * @returns the part
   */
  private getPartAt(content: string, index: number) {
    const mention = this.findMentionAt(content, index);
    if (mention) return mention;
    const end = this.findNextMentionStart(content, index + 1);
    return this.createTextPart(content.slice(index, end));
  }

  /**
   * Finds the position where the next mention starts.
   * @param content - whole message text
   * @param start - position to start searching from
   * @returns position of the next mention, or the text length if there is none
   */
  private findNextMentionStart(content: string, start: number) {
    let index = start;
    while (index < content.length && !this.findMentionAt(content, index)) {
      index++;
    }
    return index;
  }

  /**
   * Creates a message part with plain text (no mention).
   * @param text - the plain text
   * @returns the message part
   */
  private createTextPart(text: string): MessagePart {
    return { text: text, user: null, channel: null };
  }

  /**
   * Checks whether a character is a space, tab or line break.
   * @param char - a single character
   * @returns true if it is whitespace
   */
  private isWhitespace(char: string) {
    return char.trim() === '';
  }

  /**
   * Checks whether a mention (@name of a user / #name of an own channel) starts at a position in the text.
   * @param content - whole message text
   * @param index - position in the text
   * @returns the mention as a part, otherwise null
   */
  private findMentionAt(content: string, index: number): MessagePart | null {
    const char = content[index];
    if (char !== '@' && char !== '#') return null;
    if (index > 0 && !this.isWhitespace(content[index - 1])) return null;
    const rest = content.slice(index + 1);
    if (char === '@') {
      const user = this.findMentionedUser(rest);
      if (!user) return null;
      return { text: '@' + user.name, user: user, channel: null };
    }
    const channel = this.findMentionedChannel(rest);
    if (!channel) return null;
    return { text: '#' + channel.name, user: null, channel: channel };
  }

  /**
   * Looks up the user with the longest name the text starts with (so "Steffi Vngls" wins over "Steffi").
   * @param text - text after the @
   * @returns found user, otherwise null
   */
  private findMentionedUser(text: string) {
    let found: User | null = null;
    for (const user of this.supabase.users()) {
      if (!text.startsWith(user.name)) continue;
      if (!this.isWordEnd(text, user.name.length)) continue;
      if (!found || user.name.length > found.name.length) found = user;
    }
    return found;
  }

  /**
   * Looks up the own channel with the longest name the text starts with.
   * @param text - text after the #
   * @returns found channel, otherwise null
   */
  private findMentionedChannel(text: string) {
    let found: Channel | null = null;
    for (const channel of this.supabase.myChannels()) {
      if (!text.startsWith(channel.name)) continue;
      if (!this.isWordEnd(text, channel.name.length)) continue;
      if (!found || channel.name.length > found.name.length) found = channel;
    }
    return found;
  }

  /**
   * Checks whether a word ends at a position (end of text or no letter/digit, umlauts count as letters).
   * @param text - text
   * @param position - position right after the name
   * @returns true if the word ends there
   */
  private isWordEnd(text: string, position: number) {
    if (position >= text.length) return true;
    const isLetterOrDigit = /[\p{L}\p{N}]/u.test(text[position]);
    return !isLetterOrDigit;
  }
}
