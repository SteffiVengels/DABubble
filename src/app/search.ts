import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';
import { Channel } from './shared/interfaces/channel';
import { User } from './shared/interfaces/user';
import { Message } from './shared/interfaces/message';

/**
 * Durchsucht die geladenen Channels, User und Nachrichten – genutzt von Header-Suche, Neue Nachricht und @-Erwähnungen.
 * Searches the loaded channels, users and messages – used by the header search, new message and @-mentions.
 */
/** Service ist in der ganzen App verfügbar (eine Instanz für alle) */
@Injectable({
    providedIn: 'root',
})
export class Search {
    /** supabase = Supabase Service (für channels, users und messages) */
    private supabase = inject(Supabase);

    /**
     * Bereitet einen Suchtext vor: Leerzeichen am Rand weg und alles klein geschrieben.
     * Prepares a search text: trims spaces and converts everything to lower case.
     * @param term - eingegebener Suchtext / entered search text
     * @returns vorbereiteter Suchtext / prepared search text
     */
    private normalize(term: string) {
        /** gib zurück: Suchtext ohne Leerzeichen am Rand, in Kleinbuchstaben */
        return term.trim().toLowerCase();
    }

    /**
     * Findet eigene Channels, deren Name den Suchtext enthält.
     * Finds own channels whose name contains the search text.
     * @param term - Suchtext / search text
     * @returns passende Channels / matching channels
     */
    findChannels(term: string): Channel[] {
        /** search = vorbereiteter Suchtext */
        const search = this.normalize(term);
        /** wenn (Suchtext leer) dann gib alle eigenen Channels zurück (z. B. nach "#" ohne Text) */
        if (!search) return this.supabase.myChannels();
        /** gib zurück: filtere myChannels, behalte Channel, wenn (Name enthält Suchtext) */
        return this.supabase.myChannels().filter(channel =>
            channel.name.toLowerCase().includes(search)
        );
    }

    /**
     * Findet User, deren Name oder E-Mail den Suchtext enthält.
     * Finds users whose name or email contains the search text.
     * @param term - Suchtext / search text
     * @returns passende User / matching users
     */
    findUsers(term: string): User[] {
        /** search = vorbereiteter Suchtext */
        const search = this.normalize(term);
        /** wenn (Suchtext leer) dann gib alle User zurück (z. B. nach "@" ohne Text) */
        if (!search) return this.supabase.directMessageUsers();
        /** gib zurück: filtere directMessageUsers */
        return this.supabase.directMessageUsers().filter(user =>
            /** behalte User, wenn (Name enthält Suchtext) */
            user.name.toLowerCase().includes(search) ||
            /** oder (E-Mail enthält Suchtext) */
            user.email.toLowerCase().includes(search)
        );
    }

    /**
     * Findet Nachrichten aus eigenen Channels und Direktnachrichten, deren Text den Suchtext enthält.
     * Finds messages from own channels and direct messages whose text contains the search text.
     * @param term - Suchtext / search text
     * @returns passende Nachrichten, neueste zuerst / matching messages, newest first
     */
    findMessages(term: string): Message[] {
        /** search = vorbereiteter Suchtext */
        const search = this.normalize(term);
        /** wenn (Suchtext kürzer als 2 Zeichen) dann gib leere Liste zurück (sonst passt fast jede Nachricht) */
        if (search.length < 2) return [];
        /** myChannelIds = IDs aller eigenen Channels */
        const myChannelIds = this.supabase.myChannels().map(channel => channel.id);
        /** results = filtere messages */
        const results = this.supabase.messages().filter(message =>
            /** behalte Nachricht, wenn (Text enthält Suchtext) */
            message.content.toLowerCase().includes(search) &&
            /** und (Direktnachricht oder aus einem eigenen Channel) */
            (message.channel_id === null || myChannelIds.includes(message.channel_id))
        );
        /** gib zurück: Ergebnisse umgedreht (neueste Nachricht zuerst) */
        return results.reverse();
    }

  /**
   * Prüft, ob es schon einen Channel mit diesem Namen gibt (Groß-/Kleinschreibung egal).
   * Checks whether a channel with this name already exists (case-insensitive).
   * @param name - gewünschter Channel-Name / desired channel name
   * @param exceptChannelId - ID vom Channel, der ignoriert wird (beim Umbenennen der eigene), Start: null
   * @returns true, wenn der Name vergeben ist / true if the name is taken
   */
  isChannelNameTaken(name: string, exceptChannelId: number | null = null) {
    /** search = vorbereiteter Name */
    const search = this.normalize(name);
    /** gib zurück: gibt es in allen channels einen Channel */
    return this.supabase.channels().some(channel =>
      /** mit (gleichem Namen, klein geschrieben) */
      channel.name.toLowerCase() === search &&
      /** und (nicht der ignorierte Channel) */
      channel.id !== exceptChannelId
    );
  }
}
