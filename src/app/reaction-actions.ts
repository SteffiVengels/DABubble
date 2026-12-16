import { Injectable, inject } from '@angular/core';
import { supabaseClient } from './supabase-client';
import { Supabase } from './supabase';

/**
 * Changes to reactions: add, remove and toggle an emoji reaction of the signed-in user.
 */
@Injectable({
  providedIn: 'root',
})
export class ReactionActions {
  private supabase = inject(Supabase);

  /**
   * Adds the reaction if it does not exist yet, otherwise removes it.
   * @param messageId - ID of the message
   * @param emojiCode - code of the emoji, e.g. '1f44d'
   * @returns true if the change was saved, otherwise false
   */
  async toggleReaction(messageId: number, emojiCode: string) {
    const myId = this.supabase.currentUserId();
    if (!myId) return false;
    if (this.hasReacted(messageId, myId, emojiCode)) {
      return this.removeReaction(messageId, myId, emojiCode);
    }
    return this.addReaction(messageId, myId, emojiCode);
  }

  /**
   * Checks whether a user has already reacted to a message with an emoji.
   * @param messageId - ID of the message
   * @param userId - ID of the user
   * @param emojiCode - code of the emoji
   * @returns true if the reaction exists
   */
  private hasReacted(messageId: number, userId: string, emojiCode: string) {
    for (const reaction of this.supabase.reactions()) {
      const sameMessage = reaction.message_id === messageId;
      const sameUser = reaction.user_id === userId;
      const sameEmoji = reaction.emoji_code === emojiCode;
      if (sameMessage && sameUser && sameEmoji) return true;
    }
    return false;
  }

  /**
   * Saves a reaction of a user to a message.
   * @param messageId - ID of the message
   * @param userId - ID of the user
   * @param emojiCode - code of the emoji
   * @returns true if the reaction was saved, otherwise false
   */
  private async addReaction(messageId: number, userId: string, emojiCode: string) {
    const row = { message_id: messageId, user_id: userId, emoji_code: emojiCode };
    const result = await supabaseClient.from('reactions').insert(row);
    if (result.error) {
      console.error('Error adding reaction:', result.error);
      return false;
    }
    await this.supabase.getReactions();
    return true;
  }

  /**
   * Deletes a reaction of a user from a message.
   * @param messageId - ID of the message
   * @param userId - ID of the user
   * @param emojiCode - code of the emoji
   * @returns true if the reaction was deleted, otherwise false
   */
  private async removeReaction(messageId: number, userId: string, emojiCode: string) {
    const result = await supabaseClient.from('reactions').delete()
      .eq('message_id', messageId).eq('user_id', userId).eq('emoji_code', emojiCode);
    if (result.error) {
      console.error('Error removing reaction:', result.error);
      return false;
    }
    await this.supabase.getReactions();
    return true;
  }
}
