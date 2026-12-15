import { Component, computed, inject, input, signal } from '@angular/core';
import { Supabase } from '../../../supabase';
import { ChatState } from '../../../chat-state';
import { Search } from '../../../search';
import { Channel } from '../../interfaces/channel';
import { User } from '../../interfaces/user';
import { Message } from '../../interfaces/message';
import { StatusDot } from '../status-dot/status-dot';

/**
 * Suchfeld mit Ergebnisliste (Channels, Personen, Nachrichten) – im Header und im mobilen Workspace-Menü.
 * Search field with result list (channels, people, messages) – in the header and in the mobile workspace menu.
 */
@Component({
  selector: 'app-search-bar',
  imports: [StatusDot],
  templateUrl: './search-bar.html',
  styleUrl: './search-bar.scss',
  host: {
    /** wenn (irgendwo im Dokument geklickt wird) dann searchOpen = false (Ergebnisse schließen) */
    '(document:click)': 'searchOpen.set(false)',
    /** wenn (in die Suche geklickt wird) dann Klick nicht ans Dokument weitergeben (Ergebnisse bleiben offen) */
    '(click)': '$event.stopPropagation()',
  },
})
export class SearchBar {
  /** supabase = Supabase Service */
  supabase = inject(Supabase);
  /** chatState = ChatState Service (welcher Chat offen ist) */
  chatState = inject(ChatState);
  /** search = Search Service (filtert Channels, User und Nachrichten) */
  search = inject(Search);

  /** placeholder = Text im leeren Suchfeld (kommt von der Eltern-Komponente), Start: leer */
  placeholder = input('');
  /** inputId = eindeutige ID fürs Input-Feld (die Suche gibt es zweimal auf der Seite) */
  inputId = input.required<string>();

  /** searchTerm = Text im Suchfeld, Start: leer */
  searchTerm = signal('');
  /** searchOpen = ob die Suchergebnisse zu sehen sind, Start: false */
  searchOpen = signal(false);

  /** foundChannels = eigene Channels, die zum Suchtext passen */
  foundChannels = computed(() => {
    /** term = Suchtext ohne Leerzeichen am Rand */
    const term = this.searchTerm().trim();
    /** wenn (Suchtext beginnt mit #) dann suche Channels mit dem Text nach dem # */
    if (term.startsWith('#')) return this.search.findChannels(term.slice(1));
    /** wenn (Suchtext beginnt mit @) dann gib leere Liste zurück (es wird nur nach Personen gesucht) */
    if (term.startsWith('@')) return [];
    /** sonst suche Channels mit dem ganzen Text */
    return this.search.findChannels(term);
  });

  /** foundUsers = User, die zum Suchtext passen */
  foundUsers = computed(() => {
    /** term = Suchtext ohne Leerzeichen am Rand */
    const term = this.searchTerm().trim();
    /** wenn (Suchtext beginnt mit @) dann suche User mit dem Text nach dem @ */
    if (term.startsWith('@')) return this.search.findUsers(term.slice(1));
    /** wenn (Suchtext beginnt mit #) dann gib leere Liste zurück (es wird nur nach Channels gesucht) */
    if (term.startsWith('#')) return [];
    /** sonst suche User mit dem ganzen Text */
    return this.search.findUsers(term);
  });

  /** foundMessages = Nachrichten, die zum Suchtext passen */
  foundMessages = computed(() => {
    /** term = Suchtext ohne Leerzeichen am Rand */
    const term = this.searchTerm().trim();
    /** wenn (Suchtext beginnt mit # oder @) dann gib leere Liste zurück (nur Channels bzw. Personen) */
    if (term.startsWith('#') || term.startsWith('@')) return [];
    /** sonst suche Nachrichten mit dem ganzen Text */
    return this.search.findMessages(term);
  });

  /** hasResults = ob es mindestens einen Treffer gibt */
  hasResults = computed(() =>
    /** gib zurück: (Channels gefunden) oder (User gefunden) oder (Nachrichten gefunden) */
    this.foundChannels().length > 0 || this.foundUsers().length > 0 || this.foundMessages().length > 0
  );

  /**
     * Speichert den Suchtext aus dem Header und öffnet die Ergebnisse.
     * Stores the search text from the header and opens the results.
     * @param event - Input-Ereignis vom Suchfeld / input event from the search field
     */
  onSearch(event: Event) {
    /** searchTerm = Wert aus dem Input-Feld (event.target als Input-Element behandeln) */
    this.searchTerm.set((event.target as HTMLInputElement).value);
    /** searchOpen = true (Ergebnisse anzeigen) */
    this.searchOpen.set(true);
  }

  /**
   * Leert das Suchfeld und schließt die Ergebnisse.
   * Clears the search field and closes the results.
   */
  clearSearch() {
    /** searchTerm = leer */
    this.searchTerm.set('');
    /** searchOpen = false */
    this.searchOpen.set(false);
  }

  /**
   * Öffnet einen gefundenen Channel.
   * Opens a found channel.
   * @param channel - angeklickter Channel / clicked channel
   */
  openSearchChannel(channel: Channel) {
    /** Channel öffnen */
    this.chatState.openChannel(channel.id);
    /** Suche leeren und schließen */
    this.clearSearch();
  }

  /**
   * Öffnet die Direktnachricht mit einem gefundenen User.
   * Opens the direct message with a found user.
   * @param user - angeklickter User / clicked user
   */
  openSearchUser(user: User) {
    /** Direktnachricht mit User öffnen */
    this.chatState.openDirectMessage(user.id);
    /** Suche leeren und schließen */
    this.clearSearch();
  }

  /**
     * Öffnet den Chat (und ggf. Thread) einer gefundenen Nachricht.
     * Opens the chat (and thread, if any) of a found message.
     * @param message - angeklickte Nachricht / clicked message
     */
  openSearchMessage(message: Message) {
    /** Chat der Nachricht öffnen */
    this.chatState.openChatOfMessage(message);
    /** Suche leeren und schließen */
    this.clearSearch();
  }

  /**
   * Gibt den Namen vom Chat einer Nachricht zurück (#channel oder @Person).
   * Returns the name of a message's chat (#channel or @person).
   * @param message - Nachricht / message
   * @returns Name vom Chat / name of the chat
   */
  getChatName(message: Message) {
    /** wenn (Nachricht gehört zu einem Channel) dann */
    if (message.channel_id !== null) {
      /** channel = suche in channels den Channel mit (id ist gleich channel_id) */
      const channel = this.supabase.channels().find(channel => channel.id === message.channel_id);
      /** gib zurück: # + Channel-Name, sonst 'Unbekannt' */
      return '#' + (channel?.name ?? 'Unbekannt');
    }
    /** partnerId = ID vom Gesprächspartner */
    const partnerId = this.chatState.getConversationPartnerId(message.conversation_id);
    /** gib zurück: @ + Name vom Gesprächspartner */
    return '@' + this.getUserName(partnerId ?? '');
  }

  /**
   * Sucht den Namen zu einer User-ID.
   * Looks up the name for a user ID.
   * @param userId - ID vom User / ID of the user
   * @returns Name vom User, sonst 'Unbekannt' / the user's name, otherwise 'Unbekannt'
   */
  getUserName(userId: string) {
    /** gib zurück: suche in users den User mit (user.id ist gleich userId) und nimm seinen Namen, sonst 'Unbekannt' */
    return this.supabase.users().find(user => user.id === userId)?.name ?? 'Unbekannt';
  }
}