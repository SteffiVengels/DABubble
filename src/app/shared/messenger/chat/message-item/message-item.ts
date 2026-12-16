import { Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Supabase } from '../../../../supabase';
import { MessageActions } from '../../../../message-actions';
import { ReactionActions } from '../../../../reaction-actions';
import { Message } from '../../../interfaces/message';
import { User } from '../../../interfaces/user';
import { Emoji } from '../../../interfaces/emoji';
import { ReactionGroup } from '../../../interfaces/reaction';
import { getEmojiPath } from '../../../emojis';
import { EmojiPicker } from '../../emoji-picker/emoji-picker';
import { ChatState } from '../../../../chat-state';
import { MessageListState } from '../message-list/message-list-state';
import { MentionParser } from '../../../../mention-parser';

/**
 * A single message with reactions, reaction bar, options menu and edit mode.
 * Must be placed inside a MessageList (needs its MessageListState).
 */
@Component({
  selector: 'app-message-item',
  imports: [DatePipe, EmojiPicker],
  templateUrl: './message-item.html',
  styleUrl: './message-item.scss',
})
export class MessageItem {
  supabase = inject(Supabase);
  messageActions = inject(MessageActions);
  reactionActions = inject(ReactionActions);
  state = inject(MessageListState);
  chatState = inject(ChatState);
  mentionParser = inject(MentionParser);
  private elementRef = inject(ElementRef);

  message = input.required<Message>();
  inThread = input(false);
  showProfile = output<User>();

  editMessageInput = signal('');
  showAllReactions = signal(false);
  maxReactionsDesktop = 20;
  maxReactionsMobile = 6;

  getEmojiPath = getEmojiPath;

  sender = computed(() => this.supabase.getUserById(this.message().sender_id));

  isOwn = computed(() => this.message().sender_id === this.supabase.currentUserId());

  isHighlighted = computed(() => this.chatState.highlightMessageId() === this.message().id);

  isEditing = computed(() => this.state.editMessageId() === this.message().id);

  isAnyEditing = computed(() => this.state.editMessageId() !== null);

  replies = computed(() => {
    const messageId = this.message().id;
    return this.supabase.messages().filter(message => message.parent_id === messageId);
  });

  lastReply = computed(() => {
    const replies = this.replies();
    if (replies.length === 0) return null;
    return replies[replies.length - 1];
  });

  /**
   * Scrolls to the message as soon as it is jumped to from the search and ends the highlight after 2 seconds.
   */
  constructor() {
    effect(() => {
      if (!this.isHighlighted()) return;
      this.elementRef.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => this.chatState.highlightMessageId.set(null), 2000);
    });
  }

  /**
   * The message text split into plain text and mentions (@user / #channel).
   */
  contentParts = computed(() => this.mentionParser.splitIntoParts(this.message().content));

  /**
   * The two emojis I used most recently for the reaction bar, filled up with ✅ and 👍.
   */
  recentEmojis = computed(() => {
    const codes = this.getMyLastEmojis();
    const fallbacks = ['2705', '1f44d'];
    for (const fallback of fallbacks) {
      if (codes.length < 2 && !codes.includes(fallback)) codes.push(fallback);
    }
    return codes;
  });

  /**
   * Collects the codes of the (at most) two different emojis I reacted with most recently.
   * @returns emoji codes, newest first
   */
  getMyLastEmojis() {
    const myId = this.supabase.currentUserId();
    const reactions = this.supabase.reactions();
    const codes: string[] = [];
    for (let i = reactions.length - 1; i >= 0 && codes.length < 2; i--) {
      const reaction = reactions[i];
      if (reaction.user_id !== myId) continue;
      if (!codes.includes(reaction.emoji_code)) codes.push(reaction.emoji_code);
    }
    return codes;
  }

  /**
   * Reactions of this message, grouped per emoji.
   */
  reactionGroups = computed(() => {
    const messageId = this.message().id;
    const myId = this.supabase.currentUserId();
    const groups: ReactionGroup[] = [];
    for (const reaction of this.supabase.reactions()) {
      if (reaction.message_id !== messageId) continue;
      const group = this.findOrCreateGroup(groups, reaction.emoji_code);
      group.count++;
      group.userIds.push(reaction.user_id);
      if (reaction.user_id === myId) group.reactedByMe = true;
    }
    return groups;
  });

  /**
   * Looks up the group of an emoji in the list; creates an empty group if there is none yet.
   * @param groups - list of groups built so far
   * @param code - code of the emoji
   * @returns the group of this emoji
   */
  findOrCreateGroup(groups: ReactionGroup[], code: string) {
    for (const group of groups) {
      if (group.code === code) return group;
    }
    const newGroup: ReactionGroup = { code: code, count: 0, reactedByMe: false, userIds: [] };
    groups.push(newGroup);
    return newGroup;
  }

  /**
   * Builds the names for the reaction tooltip, e.g. "Sofia Müller und Du".
   * @param group - reaction group
   * @returns names as text
   */
  getReactionNames(group: ReactionGroup) {
    const myId = this.supabase.currentUserId();
    const names: string[] = [];
    for (const userId of group.userIds) {
      if (userId !== myId) names.push(this.supabase.getUserName(userId));
    }
    if (group.reactedByMe) names.push('Du');
    if (names.length === 1) return names[0];
    const lastName = names[names.length - 1];
    const otherNames = names.slice(0, names.length - 1);
    return otherNames.join(', ') + ' und ' + lastName;
  }

  /**
   * Returns the matching verb for the reaction tooltip.
   * @param group - reaction group
   * @returns the German verb: 'hast reagiert', 'hat reagiert' or 'haben reagiert'
   */
  getReactionVerb(group: ReactionGroup) {
    if (group.count > 1) return 'haben reagiert';
    if (group.reactedByMe) return 'hast reagiert';
    return 'hat reagiert';
  }

  /**
   * Tells the parent that the sender's profile should be opened.
   */
  openSenderProfile() {
    const user = this.sender();
    if (user) this.showProfile.emit(user);
  }

  /**
   * Opens or closes the options menu of this message.
   */
  toggleOptions() {
    const messageId = this.message().id;
    if (this.state.openOptionsId() === messageId) {
      this.state.openOptionsId.set(null);
    } else {
      this.state.openOptionsId.set(messageId);
    }
  }

  /**
   * Opens or closes the reaction picker of this message and checks whether it should open upwards or downwards.
   * @param event - click event from the emoji button
   * @param source - where it was clicked: 'bar' or 'reactions'
   */
  toggleReactionPicker(event: MouseEvent, source: 'bar' | 'reactions' = 'bar') {
    const messageId = this.message().id;
    const button = event.currentTarget as HTMLElement;
    this.state.reactionPickerBelow.set(this.shouldOpenBelow(button));
    const alreadyOpen = this.state.isReactionPickerOpen(messageId, source);
    this.state.reactionPickerSource.set(source);
    if (alreadyOpen) {
      this.state.reactionPickerId.set(null);
    } else {
      this.state.reactionPickerId.set(messageId);
    }
  }

  /**
   * Checks whether the reaction picker should open below the button (too little space above in the message list).
   * @param button - the clicked emoji button
   * @returns true if the picker should open downwards
   */
  shouldOpenBelow(button: HTMLElement) {
    const buttonRect = button.getBoundingClientRect();
    let listTop = 0;
    let listBottom = window.innerHeight;
    const list = button.closest('.messages-wrapper');
    if (list) {
      listTop = list.getBoundingClientRect().top;
      listBottom = list.getBoundingClientRect().bottom;
    }
    const spaceAbove = buttonRect.top - listTop;
    const spaceBelow = listBottom - buttonRect.bottom;
    return spaceAbove < 250 && spaceBelow > spaceAbove;
  }

  /**
   * Sets the reaction chosen in the picker and closes the picker.
   * @param emoji - selected emoji
   */
  addReactionFromPicker(emoji: Emoji) {
    this.reactionActions.toggleReaction(this.message().id, emoji.code);
    this.state.reactionPickerId.set(null);
  }

  /**
   * Starts edit mode for this message.
   */
  showEditMessage() {
    this.state.editMessageId.set(this.message().id);
    this.editMessageInput.set(this.message().content);
  }

  /**
   * Ends edit mode without saving.
   */
  cancelEditMessage() {
    this.state.editMessageId.set(null);
    this.editMessageInput.set('');
  }

  /**
   * Opens or closes the emoji picker in the edit field.
   */
  toggleEditEmojiPicker() {
    this.state.editEmojiPickerOpen.set(!this.state.editEmojiPickerOpen());
  }

  /**
   * Appends an emoji to the text in the edit field and closes the picker.
   * @param emoji - selected emoji
   */
  addEmojiToEdit(emoji: Emoji) {
    this.editMessageInput.set(this.editMessageInput() + emoji.char);
    this.state.editEmojiPickerOpen.set(false);
  }

  /**
   * Saves the changed text to Supabase and ends edit mode.
   */
  async saveEditMessage() {
    const content = this.editMessageInput().trim();
    if (!content) return;
    const success = await this.messageActions.updateMessage(this.message().id, content);
    if (success) this.cancelEditMessage();
  }
}
