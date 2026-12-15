import { Component, computed, inject, model, signal } from '@angular/core';
import { Supabase } from '../../../../supabase';
import { Search } from '../../../../search';
import { Channel } from '../../../interfaces/channel';
import { User } from '../../../interfaces/user';
import { Recipient } from '../../../interfaces/recipient';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Kopf von "Neue Nachricht": Empfänger per #channel, @Person oder E-Mail suchen und auswählen.
 * Header of "new message": search and select a recipient via #channel, @person or email.
 */
@Component({
  selector: 'app-nm-header',
  imports: [StatusDot],
  templateUrl: './nm-header.html',
  styleUrl: './nm-header.scss',
})
export class NmHeader {
  /** supabase = Supabase Service (für Online-Status) */
  supabase = inject(Supabase);
  /** search = Search Service (filtert Channels und User) */
  search = inject(Search);

  /** recipient = ausgewählter Empfänger, geteilt mit der Eltern-Komponente per [(recipient)], Start: null */
  recipient = model<Recipient | null>(null);

  /** searchTerm = Text im Feld "An:", Start: leer */
  searchTerm = signal('');

  /** foundChannels = Channels, die zum Suchtext passen (nur bei # am Anfang) */
  foundChannels = computed(() => {
    /** term = Suchtext ohne Leerzeichen am Rand */
    const term = this.searchTerm().trim();
    /** wenn (Suchtext beginnt nicht mit #) dann gib leere Liste zurück */
    if (!term.startsWith('#')) return [];
    /** gib zurück: Channels mit dem Text nach dem # */
    return this.search.findChannels(term.slice(1));
  });

  /** foundUsers = User, die zum Suchtext passen (bei @ am Anfang oder per E-Mail) */
  foundUsers = computed(() => {
    /** term = Suchtext ohne Leerzeichen am Rand */
    const term = this.searchTerm().trim();
    /** wenn (Suchtext beginnt mit @) dann gib User mit dem Text nach dem @ zurück */
    if (term.startsWith('@')) return this.search.findUsers(term.slice(1));
    /** wenn (Suchtext leer oder beginnt mit #) dann gib leere Liste zurück */
    if (!term || term.startsWith('#')) return [];
    /** sonst gib User zurück, deren E-Mail (oder Name) den Text enthält */
    return this.search.findUsers(term);
  });

  /**
   * Speichert den Text aus dem Feld "An:".
   * Stores the text from the "to" field.
   * @param event - Input-Ereignis vom Feld / input event from the field
   */
  onSearch(event: Event) {
    /** searchTerm = Wert aus dem Input-Feld (event.target als Input-Element behandeln) */
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  /**
   * Wählt einen Channel als Empfänger aus.
   * Selects a channel as recipient.
   * @param channel - angeklickter Channel / clicked channel
   */
  selectChannel(channel: Channel) {
    /** recipient = Channel (Eltern-Komponente bekommt das automatisch mit) */
    this.recipient.set({ type: 'channel', channel });
    /** searchTerm = leer (Ergebnisliste schließt sich) */
    this.searchTerm.set('');
  }

  /**
   * Wählt einen User als Empfänger aus.
   * Selects a user as recipient.
   * @param user - angeklickter User / clicked user
   */
  selectUser(user: User) {
    /** recipient = User */
    this.recipient.set({ type: 'user', user });
    /** searchTerm = leer (Ergebnisliste schließt sich) */
    this.searchTerm.set('');
  }

  /**
   * Entfernt den ausgewählten Empfänger wieder.
   * Removes the selected recipient again.
   */
  removeRecipient() {
    /** recipient = null (Feld "An:" ist wieder leer) */
    this.recipient.set(null);
  }
}
