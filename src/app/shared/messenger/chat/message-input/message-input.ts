import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmojiPicker } from '../../emoji-picker/emoji-picker';
import { Emoji } from '../../../interfaces/emoji';
import { Supabase } from '../../../../supabase';
import { Search } from '../../../../search';
import { ChatState } from '../../../../chat-state';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Input field for new messages (channel, direct message or thread).
 * The component does not know WHERE the message goes – the parent decides that via sendMessage.
 */
@Component({
  selector: 'app-message-input',
  imports: [ReactiveFormsModule, EmojiPicker, StatusDot],
  templateUrl: './message-input.html',
  styleUrl: './message-input.scss',
  host: { '(document:click)': 'onDocumentClick()' },
})
export class MessageInput {
  supabase = inject(Supabase);
  search = inject(Search);
  chatState = inject(ChatState);

  placeholder = input('');
  focusOnChatChange = input(false);

  /**
   * IDs of the users that may be mentioned with @ in this chat. null means everyone may be mentioned.
   */
  mentionUserIds = input<string[] | null>(null);

  /**
   * sendMessage = function from the parent component that actually saves the text (required input).
   * It receives the text and returns true (saved) or false (error).
   * That is why there is no output(): with an output() we could not wait to see whether sending worked.
   */
  sendMessage = input.required<(text: string) => Promise<boolean>>();

  textarea = viewChild.required<ElementRef<HTMLTextAreaElement>>('textarea');

  emojiPickerOpen = signal(false);
  isSending = signal(false);

  mentionTrigger = signal<'@' | '#' | null>(null);
  mentionTerm = signal('');
  mentionStart = 0;

  messageForm = new FormGroup({
    text: new FormControl('', [Validators.required, Validators.pattern(/\S/)]),
  });

  mentionUsers = computed(() => {
    if (this.mentionTrigger() !== '@') return [];
    const users = this.search.findUsers(this.mentionTerm());
    const allowedIds = this.mentionUserIds();
    if (!allowedIds) return users;
    return users.filter(user => allowedIds.includes(user.id));
  });

  mentionChannels = computed(() => {
    if (this.mentionTrigger() !== '#') return [];
    return this.search.findChannels(this.mentionTerm());
  });

  /**
   * Puts the focus into the text field when the chat changes, so you can start typing right away.
   */
  constructor() {
    effect(() => {
      this.chatState.activeChat();
      if (this.focusOnChatChange()) this.textarea().nativeElement.focus();
    });
  }

  /**
   * Closes the emoji picker and the suggestion list on a click anywhere in the document.
   */
  onDocumentClick() {
    this.emojiPickerOpen.set(false);
    this.closeMention();
  }

  /**
   * Returns the current text of the input field.
   * @returns the text, empty if there is none
   */
  getText() {
    const text = this.messageForm.controls.text.value;
    if (!text) return '';
    return text;
  }

  /**
   * Writes a new text into the input field.
   * @param text - the new text
   */
  setText(text: string) {
    this.messageForm.controls.text.setValue(text);
  }

  /**
   * Checks whether a character is a space, tab or line break.
   * @param char - a single character
   * @returns true if it is whitespace
   */
  isWhitespace(char: string) {
    return char.trim() === '';
  }

  /**
   * Opens or closes the emoji picker of the input field.
   */
  toggleEmojiPicker() {
    this.emojiPickerOpen.set(!this.emojiPickerOpen());
  }

  /**
   * Appends an emoji to the text in the input field and closes the picker.
   * @param emoji - selected emoji
   */
  addEmoji(emoji: Emoji) {
    this.setText(this.getText() + emoji.char);
    this.emojiPickerOpen.set(false);
  }

  /**
   * On Enter, submits the form; Shift + Enter keeps the normal line break.
   * @param event - keyboard event from the text field
   */
  onEnter(event: Event) {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.shiftKey) return;
    keyEvent.preventDefault();
    if (this.insertFirstMention()) return;
    const textarea = keyEvent.target as HTMLTextAreaElement;
    if (textarea.form) textarea.form.requestSubmit();
  }

  /**
   * Checks after every input whether a word starting with @ or # is right before the cursor and opens the suggestions.
   */
  checkMention() {
    const textarea = this.textarea().nativeElement;
    const textBeforeCursor = textarea.value.slice(0, textarea.selectionStart);
    const wordStart = this.findWordStart(textBeforeCursor);
    const word = textBeforeCursor.slice(wordStart);
    const trigger = this.getMentionTrigger(word);
    if (!trigger) {
      this.closeMention();
      return;
    }
    this.mentionTrigger.set(trigger);
    this.mentionTerm.set(word.slice(1));
    this.mentionStart = wordStart;
  }

  /**
   * Finds where the last word of a text starts (the position after the last space or line break).
   * @param text - text before the cursor
   * @returns start position of the last word
   */
  findWordStart(text: string) {
    let wordStart = text.length;
    while (wordStart > 0 && !this.isWhitespace(text[wordStart - 1])) {
      wordStart--;
    }
    return wordStart;
  }

  /**
   * Checks whether a word starts a mention.
   * @param word - the word before the cursor
   * @returns '@' for a person, '#' for a channel, otherwise null
   */
  getMentionTrigger(word: string) {
    if (word.startsWith('@')) return '@';
    if (word.startsWith('#')) return '#';
    return null;
  }

  /**
   * Closes the suggestion list.
   */
  closeMention() {
    this.mentionTrigger.set(null);
    this.mentionTerm.set('');
  }

  /**
   * Replaces the typed @word or #word with the full name and puts the cursor behind it.
   * @param name - name of the user or channel
   */
  insertMention(name: string) {
    const textarea = this.textarea().nativeElement;
    const text = this.getText();
    const before = text.slice(0, this.mentionStart);
    const after = text.slice(textarea.selectionStart);
    const mention = this.mentionTrigger() + name + ' ';
    this.setText(before + mention + after);
    this.closeMention();
    const cursor = before.length + mention.length;
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
  }

  /**
   * Inserts the first suggestion (for Enter while the list is open).
   * @returns true if something was inserted
   */
  insertFirstMention() {
    const users = this.mentionUsers();
    if (users.length > 0) {
      this.insertMention(users[0].name);
      return true;
    }
    const channels = this.mentionChannels();
    if (channels.length > 0) {
      this.insertMention(channels[0].name);
      return true;
    }
    return false;
  }

  /**
   * Inserts an @ at the cursor position when the @ button is clicked and opens the suggestions.
   */
  startMention() {
    const textarea = this.textarea().nativeElement;
    const text = this.getText();
    const cursor = textarea.selectionStart;
    const before = text.slice(0, cursor);
    const after = text.slice(cursor);
    let space = ' ';
    if (before === '' || this.isWhitespace(before[before.length - 1])) space = '';
    const newBefore = before + space + '@';
    this.setText(newBefore + after);
    textarea.focus();
    textarea.setSelectionRange(newBefore.length, newBefore.length);
    this.checkMention();
  }

  /**
   * Sends the text via the parent's function and then clears the form.
   */
  async onSubmit() {
    if (this.messageForm.invalid || this.isSending()) return;
    this.isSending.set(true);
    const text = this.getText().trim();
    const send = this.sendMessage();
    const success = await send(text);
    if (success) this.messageForm.reset();
    this.isSending.set(false);
  }
}
