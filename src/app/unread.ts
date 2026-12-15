import { Injectable, effect, inject } from '@angular/core';
import { Supabase } from './supabase';
import { ChatState } from './chat-state';
import { Message } from './shared/interfaces/message';

/**
 * Berechnet ungelesene Nachrichten pro Channel / Direktnachricht und markiert den offenen Chat als gelesen.
 * Calculates unread messages per channel / direct message and marks the open chat as read.
 */
/** Service ist in der ganzen App verfügbar (eine Instanz für alle) */
@Injectable({
  providedIn: 'root',
})
export class Unread {
  /** supabase = Supabase Service (messages, lastReads) */
  private supabase = inject(Supabase);
  /** chatState = ChatState Service (welcher Chat offen ist) */
  private chatState = inject(ChatState);

  /**
   * Startet die automatische Lese-Markierung: sobald ein Chat offen ist oder dort eine neue Nachricht ankommt, gilt er als gelesen.
   * Starts the automatic read marking: as soon as a chat is open or a new message arrives there, it counts as read.
   */
  constructor() {
    /** effect = läuft jedes Mal, wenn sich der offene Chat oder seine Nachrichten ändern */
    effect(() => {
      /** führe Funktion markActiveChatAsRead() aus */
      this.markActiveChatAsRead();
    });
  }

  /**
   * Markiert den gerade sichtbaren Chat bis zu seiner neuesten Nachricht als gelesen.
   * Marks the currently visible chat as read up to its newest message.
   */
  private markActiveChatAsRead() {
    /** chat = aktuell offener Chat */
    const chat = this.chatState.activeChat();
    /** messages = Nachrichten vom offenen Chat (ohne Thread-Antworten) */
    const messages = this.chatState.activeMessages();
    /** wenn (kein Chat oder keine Nachricht) dann beende Funktion */
    if (!chat || messages.length === 0) return;
    /** wenn (Mobile/Tablet und das Workspace-Menü statt dem Chat ist zu sehen) dann beende Funktion (Chat ist nicht sichtbar) */
    if (window.matchMedia('(max-width: 1024px)').matches && !this.chatState.chatOpen()) return;
    /** newest = Zeitpunkt der neuesten Nachricht (Liste ist nach created_at sortiert, also die letzte) */
    const newest = messages[messages.length - 1].created_at;
    /** wenn (Channel offen) dann Channel als gelesen markieren */
    if (chat.type === 'channel') this.supabase.markAsRead(chat.channelId, null, newest);
    /** wenn (Direktnachricht offen) dann Gespräch der Nachrichten als gelesen markieren */
    if (chat.type === 'directMessage') this.supabase.markAsRead(null, messages[0].conversation_id, newest);
  }

  /**
   * Zählt die ungelesenen Nachrichten in einem Channel.
   * Counts the unread messages in a channel.
   * @param channelId - ID vom Channel / ID of the channel
   * @returns Anzahl ungelesener Nachrichten / number of unread messages
   */
  unreadInChannel(channelId: number) {
    /** readUntil = bis wann der Channel gelesen wurde */
    const readUntil = this.getReadUntil(channelId, null);
    /** gib zurück: zähle Nachrichten, behalte Nachricht, wenn (channel_id ist gleich channelId) */
    return this.countUnread(readUntil, message => message.channel_id === channelId);
  }

  /**
   * Zählt die ungelesenen Direktnachrichten von einem User.
   * Counts the unread direct messages from a user.
   * @param userId - ID vom Gesprächspartner / ID of the conversation partner
   * @returns Anzahl ungelesener Nachrichten / number of unread messages
   */
  unreadWithUser(userId: string) {
    /** conversation = Gespräch mit diesem User, sonst undefined */
    const conversation = this.supabase.findConversation(userId);
    /** wenn (noch kein Gespräch) dann gib 0 zurück */
    if (!conversation) return 0;
    /** readUntil = bis wann das Gespräch gelesen wurde */
    const readUntil = this.getReadUntil(null, conversation.id);
    /** gib zurück: zähle Nachrichten, behalte Nachricht, wenn (conversation_id ist gleich Gesprächs-ID) */
    return this.countUnread(readUntil, message => message.conversation_id === conversation.id);
  }

  /**
   * Ermittelt, bis wann ein Chat gelesen wurde. Gibt es noch keine Zeile, gilt der Zeitpunkt, an dem der User erstellt wurde.
   * Determines up to when a chat was read. If there is no row yet, the time the user was created counts.
   * @param channelId - ID vom Channel oder null / ID of the channel or null
   * @param conversationId - ID vom Gespräch oder null / ID of the conversation or null
   * @returns Zeitpunkt, sonst null (noch nicht geladen) / point in time, otherwise null (not loaded yet)
   */
  private getReadUntil(channelId: number | null, conversationId: number | null) {
    /** wenn (lastReads noch nicht geladen) dann gib null zurück (keine Zahlen zeigen) */
    if (!this.supabase.lastReadsLoaded()) return null;
    /** read = Zeile für diesen Chat, sonst undefined */
    const read = this.supabase.lastReads().find(read =>
      /** suche Zeile mit (gleicher channel_id) und (gleicher conversation_id) */
      read.channel_id === channelId && read.conversation_id === conversationId
    );
    /** wenn (Zeile vorhanden) dann gib ihren Zeitpunkt zurück */
    if (read) return new Date(read.last_read_at);
    /** createdAt = Zeitpunkt, an dem der eingeloggte User erstellt wurde, sonst null */
    const createdAt = this.supabase.currentUser()?.created_at;
    /** gib zurück: wenn vorhanden, dann als Datum, sonst null */
    return createdAt ? new Date(createdAt) : null;
  }

  /**
   * Zählt fremde Hauptnachrichten eines Chats, die nach readUntil geschrieben wurden.
   * Counts other people's main messages of a chat that were written after readUntil.
   * @param readUntil - bis wann gelesen wurde / up to when it was read
   * @param belongsToChat - Funktion: gehört die Nachricht zu diesem Chat? / function: does the message belong to this chat?
   * @returns Anzahl ungelesener Nachrichten / number of unread messages
   */
  private countUnread(readUntil: Date | null, belongsToChat: (message: Message) => boolean) {
    /** wenn (kein Zeitpunkt) dann gib 0 zurück */
    if (!readUntil) return 0;
    /** myId = ID vom eingeloggten User */
    const myId = this.supabase.currentUserId();
    /** gib zurück: filtere messages und nimm die Anzahl */
    return this.supabase.messages().filter(message =>
      /** behalte Nachricht, wenn (sie zum Chat gehört) */
      belongsToChat(message) &&
      /** und (keine Thread-Antwort) */
      message.parent_id === null &&
      /** und (nicht von mir) */
      message.sender_id !== myId &&
      /** und (nach readUntil geschrieben) */
      new Date(message.created_at) > readUntil
    ).length;
  }
}
