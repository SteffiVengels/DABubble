import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmojiPicker } from '../../emoji-picker/emoji-picker';
import { Emoji } from '../../../interfaces/emoji';
import { Supabase } from '../../../../supabase';
import { Search } from '../../../../search';
import { ChatState } from '../../../../chat-state';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Eingabefeld für neue Nachrichten (Channel, Direktnachricht oder später Thread).
 * Input field for new messages (channel, direct message or later thread).
 * Die Komponente weiß nicht, WOHIN gesendet wird – das entscheidet die Eltern-Komponente über sendMessage.
 * The component does not know WHERE the message goes – the parent decides that via sendMessage.
 */
@Component({
  selector: 'app-message-input',
  imports: [ReactiveFormsModule, EmojiPicker, StatusDot],
  templateUrl: './message-input.html',
  styleUrl: './message-input.scss',
  /** wenn (irgendwo im Dokument geklickt wird) dann Emoji-Picker und Vorschlagsliste schließen */
  host: { '(document:click)': 'emojiPickerOpen.set(false); closeMention()' },
})
export class MessageInput {
  /** placeholder = Text, der im leeren Eingabefeld steht (kommt von der Eltern-Komponente), Start: leer */
  placeholder = input('');

  /** focusOnChatChange = ob das Textfeld beim Wechsel des Chats automatisch fokussiert wird (nur im Haupt-Chat), Start: false */
  focusOnChatChange = input(false);

  /**
   * sendMessage = Funktion von der Eltern-Komponente, die den Text wirklich speichert (Pflicht-Input).
   * Sie bekommt den Text und gibt true (gespeichert) oder false (Fehler) zurück.
   * Darum kein output(): bei einem output() könnten wir nicht abwarten, ob das Senden geklappt hat.
   */
  sendMessage = input.required<(text: string) => Promise<boolean>>();

  /** emojiPickerOpen = ob der Emoji-Picker am Eingabefeld offen ist, Start: false */
  emojiPickerOpen = signal(false);

  /** isSending = ob gerade eine Nachricht gesendet wird (gegen doppeltes Senden), Start: false */
  isSending = signal(false);

  /** supabase = Supabase Service (für den Online-Status in der Vorschlagsliste) */
  supabase = inject(Supabase);
  /** search = Search Service (filtert User und Channels) */
  search = inject(Search);
  /** chatState = ChatState Service (welcher Chat offen ist) */
  chatState = inject(ChatState);

  /**
   * Setzt beim Wechsel des Chats den Fokus ins Textfeld, damit man sofort schreiben kann.
   * Puts the focus into the text field when the chat changes, so you can start typing right away.
   */
  constructor() {
    /** effect = läuft jedes Mal, wenn sich der offene Chat ändert */
    effect(() => {
      /** activeChat lesen, damit der effect bei jedem Chat-Wechsel neu läuft */
      this.chatState.activeChat();
      /** wenn (Fokus beim Chat-Wechsel gewünscht) dann Textfeld fokussieren */
      if (this.focusOnChatChange()) this.textarea().nativeElement.focus();
    });
  }

  /** textarea = Referenz auf das Textfeld (per #textarea im Template), um den Cursor lesen und setzen zu können */
  textarea = viewChild.required<ElementRef<HTMLTextAreaElement>>('textarea');

  /** mentionTrigger = '@' oder '#', wenn gerade eine Erwähnung getippt wird, sonst null, Start: null */
  mentionTrigger = signal<'@' | '#' | null>(null);
  /** mentionTerm = Text zwischen @ bzw. # und dem Cursor, Start: leer */
  mentionTerm = signal('');
  /** mentionStart = Position vom @ bzw. # im Text (ab hier wird beim Einfügen ersetzt), Start: 0 */
  mentionStart = 0;

  /** mentionUsers = vorgeschlagene User (nur wenn @ getippt wird) */
  mentionUsers = computed(() => {
    /** wenn (kein @ getippt) dann gib leere Liste zurück */
    if (this.mentionTrigger() !== '@') return [];
    /** gib zurück: User, die zum Text nach dem @ passen */
    return this.search.findUsers(this.mentionTerm());
  });

  /** mentionChannels = vorgeschlagene Channels (nur wenn # getippt wird) */
  mentionChannels = computed(() => {
    /** wenn (kein # getippt) dann gib leere Liste zurück */
    if (this.mentionTrigger() !== '#') return [];
    /** gib zurück: Channels, die zum Text nach dem # passen */
    return this.search.findChannels(this.mentionTerm());
  });

  /** messageForm = Formular mit einem Feld für den Nachrichtentext */
  messageForm = new FormGroup({
    /** text = Nachrichtentext, Start: leer, Pflichtfeld und muss mind. ein Zeichen enthalten, das kein Leerzeichen ist */
    text: new FormControl('', [Validators.required, Validators.pattern(/\S/)]),
  });

  /**
   * Öffnet oder schließt den Emoji-Picker am Eingabefeld.
   * Opens or closes the emoji picker of the input field.
   */
  toggleEmojiPicker() {
    /** emojiPickerOpen = Gegenteil vom aktuellen Wert (offen → zu, zu → offen) */
    this.emojiPickerOpen.update(open => !open);
  }

  /**
   * Hängt ein Emoji an den Text im Eingabefeld an und schließt den Picker.
   * Appends an emoji to the text in the input field and closes the picker.
   * @param emoji - ausgewähltes Emoji / selected emoji
   */
  addEmoji(emoji: Emoji) {
    /** text = aktueller Text im Eingabefeld, wenn leer dann '' */
    const text = this.messageForm.controls.text.value ?? '';
    /** schreibe (alter Text + Emoji-Zeichen) zurück ins Eingabefeld */
    this.messageForm.controls.text.setValue(text + emoji.char);
    /** emojiPickerOpen = false (Picker schließen) */
    this.emojiPickerOpen.set(false);
  }

  /**
   * Schickt bei Enter das Formular ab; mit Shift + Enter bleibt der normale Zeilenumbruch.
   * On Enter, submits the form; Shift + Enter keeps the normal line break.
   * @param event - Tastatur-Ereignis aus dem Textfeld / keyboard event from the text field
   */
  onEnter(event: Event): void {
    /** keyEvent = Event als Tastatur-Event behandeln */
    const keyEvent = event as KeyboardEvent;
    /** wenn (Shift gedrückt) dann beende Funktion (normaler Zeilenumbruch bleibt) */
    if (keyEvent.shiftKey) return;
    /** Standardverhalten (neue Zeile) unterbinden */
    keyEvent.preventDefault();
    /** wenn (Vorschlagsliste offen und erster Vorschlag eingefügt) dann beende Funktion (nicht senden) */
    if (this.insertFirstMention()) return;
    /** Formular vom Textfeld abschicken (löst (ngSubmit) aus, also onSubmit()) */
    (keyEvent.target as HTMLTextAreaElement).form?.requestSubmit();
  }

  /**
   * Prüft nach jeder Eingabe, ob direkt vor dem Cursor ein Wort mit @ oder # steht, und öffnet dann die Vorschläge.
   * Checks after every input whether a word starting with @ or # is right before the cursor and opens the suggestions.
   */
  checkMention() {
    /** textarea = das echte Textfeld-Element */
    const textarea = this.textarea().nativeElement;
    /** textBeforeCursor = Text vom Anfang bis zum Cursor */
    const textBeforeCursor = textarea.value.slice(0, textarea.selectionStart);
    /** match = suche am Ende: (Textanfang oder Leerzeichen), dann @ oder #, dann Zeichen ohne Leerzeichen */
    const match = textBeforeCursor.match(/(^|\s)([@#])(\S*)$/);
    /** wenn (nichts gefunden) dann */
    if (!match) {
      /** Vorschläge schließen */
      this.closeMention();
      /** beende Funktion */
      return;
    }
    /** mentionTrigger = gefundenes Zeichen (@ oder #) */
    this.mentionTrigger.set(match[2] as '@' | '#');
    /** mentionTerm = gefundener Text nach dem Zeichen */
    this.mentionTerm.set(match[3]);
    /** mentionStart = Länge vom Text vor dem Cursor minus (Zeichen + Suchtext) = Position vom @ bzw. # */
    this.mentionStart = textBeforeCursor.length - match[2].length - match[3].length;
  }

  /**
   * Schließt die Vorschlagsliste.
   * Closes the suggestion list.
   */
  closeMention() {
    /** mentionTrigger = null (Liste verschwindet, weil beide computed leer werden) */
    this.mentionTrigger.set(null);
    /** mentionTerm = leer */
    this.mentionTerm.set('');
  }

  /**
   * Ersetzt das getippte @wort bzw. #wort durch den vollen Namen und setzt den Cursor dahinter.
   * Replaces the typed @word or #word with the full name and puts the cursor behind it.
   * @param name - Name vom User oder Channel / name of the user or channel
   */
  insertMention(name: string) {
    /** textarea = das echte Textfeld-Element */
    const textarea = this.textarea().nativeElement;
    /** text = aktueller Text im Eingabefeld, wenn leer dann '' */
    const text = this.messageForm.controls.text.value ?? '';
    /** before = Text vor dem @ bzw. # */
    const before = text.slice(0, this.mentionStart);
    /** after = Text hinter dem Cursor */
    const after = text.slice(textarea.selectionStart);
    /** mention = Zeichen + Name + Leerzeichen, z. B. '@Steffi Vngls ' */
    const mention = this.mentionTrigger() + name + ' ';
    /** schreibe (Text davor + Erwähnung + Text danach) zurück ins Eingabefeld */
    this.messageForm.controls.text.setValue(before + mention + after);
    /** Vorschläge schließen */
    this.closeMention();
    /** cursor = Position direkt hinter der Erwähnung */
    const cursor = before.length + mention.length;
    /** Textfeld wieder fokussieren (der Klick auf den Vorschlag hat den Fokus weggenommen) */
    textarea.focus();
    /** Cursor an diese Position setzen */
    textarea.setSelectionRange(cursor, cursor);
  }

  /**
   * Fügt den ersten Vorschlag ein (für Enter bei offener Liste).
   * Inserts the first suggestion (for Enter while the list is open).
   * @returns true, wenn etwas eingefügt wurde / true if something was inserted
   */
  insertFirstMention() {
    /** user = erster vorgeschlagener User, sonst undefined */
    const user = this.mentionUsers()[0];
    /** wenn (User vorhanden) dann */
    if (user) {
      /** Namen vom User einfügen */
      this.insertMention(user.name);
      /** gib true zurück */
      return true;
    }
    /** channel = erster vorgeschlagener Channel, sonst undefined */
    const channel = this.mentionChannels()[0];
    /** wenn (Channel vorhanden) dann */
    if (channel) {
      /** Namen vom Channel einfügen */
      this.insertMention(channel.name);
      /** gib true zurück */
      return true;
    }
    /** sonst gib false zurück (nichts eingefügt) */
    return false;
  }

  /**
   * Fügt beim Klick auf den @-Button ein @ an der Cursor-Stelle ein und öffnet die Vorschläge.
   * Inserts an @ at the cursor position when the @ button is clicked and opens the suggestions.
   */
  startMention() {
    /** textarea = das echte Textfeld-Element */
    const textarea = this.textarea().nativeElement;
    /** text = aktueller Text im Eingabefeld, wenn leer dann '' */
    const text = this.messageForm.controls.text.value ?? '';
    /** before = Text vor dem Cursor */
    const before = text.slice(0, textarea.selectionStart);
    /** space = Leerzeichen, wenn davor Text ohne Leerzeichen am Ende steht (sonst wäre @ kein neues Wort), sonst '' */
    const space = before === '' || /\s$/.test(before) ? '' : ' ';
    /** newBefore = Text vor dem Cursor + evtl. Leerzeichen + @ */
    const newBefore = before + space + '@';
    /** schreibe (neuer Text davor + Text hinter dem Cursor) zurück ins Eingabefeld */
    this.messageForm.controls.text.setValue(newBefore + text.slice(textarea.selectionStart));
    /** Textfeld fokussieren */
    textarea.focus();
    /** Cursor direkt hinter das @ setzen */
    textarea.setSelectionRange(newBefore.length, newBefore.length);
    /** Vorschläge öffnen (findet jetzt das @ vor dem Cursor) */
    this.checkMention();
  }

  /**
   * Sendet den Text über die Funktion der Eltern-Komponente und leert danach das Formular.
   * Sends the text via the parent's function and then clears the form.
   */
  async onSubmit() {
    /** wenn (Formular ungültig oder es wird schon gesendet) dann beende Funktion */
    if (this.messageForm.invalid || this.isSending()) return;
    /** isSending = true (weiteres Senden sperren) */
    this.isSending.set(true);
    /** text = Text aus dem Formular ohne Leerzeichen am Rand */
    const text = this.messageForm.value.text!.trim();
    /** success = warte auf: Sende-Funktion der Eltern-Komponente (text) */
    const success = await this.sendMessage()(text);
    /** wenn (success) dann Formular leeren (bei Fehler bleibt der Text stehen) */
    if (success) this.messageForm.reset();
    /** isSending = false (Senden wieder freigeben, egal ob Erfolg oder Fehler) */
    this.isSending.set(false);
  }
}
