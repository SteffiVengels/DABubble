import { Injectable, computed, inject, signal } from '@angular/core';
import { Supabase } from './supabase';
import { Message } from './shared/interfaces/message';

/**
 * ActiveChat = beschreibt, welcher Chat gerade offen ist.
 * Entweder ein Channel (mit channelId) oder eine Direktnachricht (mit userId).
 *
 * ActiveChat = describes which chat is currently open.
 * Either a channel (with channelId) or a direct message (with userId).
 */
export type ActiveChat =
  /** Channel-Chat: type ist 'channel', dazu die ID vom Channel */
  | { type: 'channel'; channelId: number }
  /** Direktnachricht: type ist 'directMessage', dazu die ID vom Gesprächspartner */
  | { type: 'directMessage'; userId: string }
  | { type: 'newMessage' };

/**
 * Hält den Zustand, welcher Chat offen ist – geteilt zwischen allen Komponenten.
 * Holds the state of which chat is open – shared between all components.
 */
/** Service ist in der ganzen App verfügbar (eine Instanz für alle) */
@Injectable({
  providedIn: 'root',
})
export class ChatState {
  /** supabase = Supabase Service (für users und channels) */
  private supabase = inject(Supabase);

  /** activeChat = Signal mit dem aktuell offenen Chat, Start: Channel "Willkommen" */
  activeChat = signal<ActiveChat | null>({ type: 'channel', channelId: this.supabase.welcomeChannelId });

  /** previousChat = Signal mit dem zuletzt offenen Chat, Start: null */
  previousChat = signal<ActiveChat | null>(null);

  activeThreadId = signal<number | null>(null);

  /** highlightMessageId = ID der Nachricht, zu der gesprungen und die kurz hervorgehoben wird (aus der Suche), Start: null */
  highlightMessageId = signal<number | null>(null);

  /** chatOpen = Signal, ob auf Mobile/Tablet der Chat statt dem Workspace-Menü zu sehen ist, Start: false (Workspace-Menü) */
  chatOpen = signal(false);

  /** activeChatType = Typ vom aktiven Chat ('channel' / 'directMessage'), sonst null */
  activeChatType = computed(() => this.activeChat()?.type ?? null);

  /** threadParent = Hauptnachricht vom offenen Thread, sonst null */
  threadParent = computed(() => {
    /** id = ID der Hauptnachricht vom offenen Thread */
    const id = this.activeThreadId();
    /** wenn (kein Thread offen) dann gib null zurück */
    if (id === null) return null;
    /** gib zurück: suche in messages die Nachricht mit (id ist gleich Thread-ID), sonst null */
    return this.supabase.messages().find(message => message.id === id) ?? null;
  });

  /** threadReplies = Antworten vom offenen Thread */
  threadReplies = computed(() => {
    /** id = ID der Hauptnachricht vom offenen Thread */
    const id = this.activeThreadId();
    /** wenn (kein Thread offen) dann gib leere Liste zurück */
    if (id === null) return [];
    /** gib zurück: filtere messages, behalte Nachricht, wenn (parent_id ist gleich Thread-ID) */
    return this.supabase.messages().filter(message => message.parent_id === id);
  });

  /** activeChannel = suche in channels den Channel mit (channel.id ist gleich aktiver channelId), sonst null */
  activeChannel = computed(() => {
    /** chat = aktueller Chat */
    const chat = this.activeChat();
    /** wenn kein Channel-Chat offen, dann null zurückgeben */
    if (chat?.type !== 'channel') return null;
    /** sonst den passenden Channel aus der Liste zurückgeben, sonst null */
    return this.supabase.channels().find(channel => channel.id === chat.channelId) ?? null;
  });

  /** activeDirectMessageUser = suche in users den User mit (user.id ist gleich aktiver userId), sonst null */
  activeDirectMessageUser = computed(() => {
    /** chat = aktueller Chat */
    const chat = this.activeChat();
    /** wenn keine Direktnachricht offen, dann null zurückgeben */
    if (chat?.type !== 'directMessage') return null;
    /** sonst den passenden User aus der Liste zurückgeben, sonst null */
    return this.supabase.users().find(user => user.id === chat.userId) ?? null;
  });

  /** activeMessages = Nachrichten vom aktiven Chat (ohne Thread-Antworten), aktualisiert sich automatisch */
  activeMessages = computed(() => {
    /** chat = aktueller Chat */
    const chat = this.activeChat();
    /** wenn (kein Chat offen) dann gib leere Liste zurück */
    if (!chat) return [];
    /** messages = alle geladenen Nachrichten */
    const messages = this.supabase.messages();
    /** wenn (Chat ist ein Channel) dann */
    if (chat.type === 'channel') {
      /** gib zurück: filtere messages */
      return messages.filter(message =>
        /** behalte Nachricht, wenn (channel_id ist gleich aktiver channelId) */
        message.channel_id === chat.channelId &&
        /** und (keine Thread-Antwort) */
        message.parent_id === null
      );
    }
    if (chat.type !== 'directMessage') return [];
    /** conversation = Funktion findConversation(ID vom Gesprächspartner) */
    const conversation = this.supabase.findConversation(chat.userId);
    /** wenn (noch kein Gespräch vorhanden) dann gib leere Liste zurück */
    if (!conversation) return [];
    /** gib zurück: filtere messages */
    return messages.filter(message =>
      /** behalte Nachricht, wenn (conversation_id ist gleich ID vom Gespräch) */
      message.conversation_id === conversation.id &&
      /** und (keine Thread-Antwort) */
      message.parent_id === null
    );
  });

  /**
   * Öffnet einen Channel-Chat.
   * Opens a channel chat.
   * @param channelId - ID vom Channel / ID of the channel
   */
  openChannel(channelId: number) {
    /** openChat mit (type 'channel', channelId) aufrufen */
    this.openChat({ type: 'channel', channelId });
  }

  openThread(messageId: number) {
    this.activeThreadId.set(messageId);
  }

  closeThread() {
    this.activeThreadId.set(null);
  }

  /**
   * Öffnet eine Direktnachricht mit einem User.
   * Opens a direct message with a user.
   * @param userId - ID vom Gesprächspartner / ID of the conversation partner
   */
  openDirectMessage(userId: string) {
    /** openChat mit (type 'directMessage', userId) aufrufen */
    this.openChat({ type: 'directMessage', userId });
  }

  openNewMessage() {
    this.openChat({ type: 'newMessage' })
  }

  /**
 * Öffnet den Chat, in dem eine Nachricht steht – bei einer Thread-Antwort zusätzlich den Thread.
 * Opens the chat that contains a message – for a thread reply also the thread.
 * @param message - Nachricht, deren Chat geöffnet werden soll / message whose chat should be opened
 */
  openChatOfMessage(message: Message) {
    /** wenn (Nachricht gehört zu einem Channel) dann Channel öffnen */
    if (message.channel_id !== null) this.openChannel(message.channel_id);
    /** partnerId = ID vom Gesprächspartner (nur bei Direktnachricht, sonst null) */
    const partnerId = this.getConversationPartnerId(message.conversation_id);
    /** wenn (Gesprächspartner gefunden) dann Direktnachricht öffnen */
    if (partnerId) this.openDirectMessage(partnerId);
    /** wenn (Thread-Antwort) dann Thread der Hauptnachricht öffnen (erst jetzt, weil openChat den Thread schließt) */
    if (message.parent_id !== null) this.openThread(message.parent_id);
    /** highlightMessageId = ID der Nachricht (message-item scrollt dann dorthin und hebt sie hervor) */
    this.highlightMessageId.set(message.id);
  }

  /**
   * Sucht zu einem Direkt-Gespräch die ID vom Gesprächspartner.
   * Looks up the conversation partner's ID for a direct conversation.
   * @param conversationId - ID vom Gespräch / ID of the conversation
   * @returns ID vom Gesprächspartner, sonst null / partner's ID, otherwise null
   */
  getConversationPartnerId(conversationId: number | null): string | null {
    /** wenn (keine Gesprächs-ID) dann gib null zurück */
    if (conversationId === null) return null;
    /** conversation = suche in directConversations das Gespräch mit (id ist gleich conversationId) */
    const conversation = this.supabase.directConversations().find(conv => conv.id === conversationId);
    /** wenn (kein Gespräch gefunden) dann gib null zurück */
    if (!conversation) return null;
    /** wenn (user1 bin ich) dann gib user2 zurück */
    if (conversation.user1_id === this.supabase.currentUserId()) return conversation.user2_id;
    /** sonst gib user1 zurück */
    return conversation.user1_id;
  }

  /**
   * Wechselt zurück zum zuletzt offenen Chat.
   * Switches back to the previously open chat.
   */
  goBack() {
    /** last = zuletzt offener Chat */
    const last = this.previousChat();
    /** wenn es keinen gibt, abbrechen */
    if (!last) return;
    /** sonst diesen Chat öffnen */
    this.openChat(last);
  }

  /**
   * Zeigt auf Mobile/Tablet wieder das Workspace-Menü (Zurück-Button im Header).
   * Shows the workspace menu again on mobile/tablet (back button in the header).
   */
  showWorkspace() {
    /** chatOpen = false (Workspace-Menü anzeigen) */
    this.chatOpen.set(false);
    /** Thread schließen (sonst wäre er beim nächsten Öffnen vom Chat noch offen) */
    this.closeThread();
  }

  /**
   * Setzt den aktiven Chat und merkt sich den vorherigen.
   * Sets the active chat and remembers the previous one.
   * @param chat - der neue Chat / the new chat
   */
  private openChat(chat: ActiveChat) {
    /** chatOpen = true (auf Mobile/Tablet Chat anzeigen, auch wenn der gleiche Chat schon aktiv ist) */
    this.chatOpen.set(true);
    /** current = aktuell offener Chat */
    const current = this.activeChat();
    /** wenn der gleiche Chat schon offen ist, abbrechen (sonst wäre previousChat = aktueller Chat) */
    if (current && this.isSameChat(current, chat)) return;
    /** previousChat = aktuell offener Chat */
    this.previousChat.set(current);
    /** activeChat = neuer Chat */
    this.activeChat.set(chat);
    /** Thread schließen (gehört zum alten Chat) */
    this.closeThread();
  }

  /**
   * Prüft, ob zwei Chats derselbe sind.
   * Checks whether two chats are the same.
   * @param a - erster Chat / first chat
   * @param b - zweiter Chat / second chat
   * @returns true, wenn gleich / true if equal
   */
  private isSameChat(a: ActiveChat, b: ActiveChat): boolean {
    /** wenn beide Channels sind, dann channelIds vergleichen */
    if (a.type === 'channel' && b.type === 'channel') return a.channelId === b.channelId;
    /** wenn beide Direktnachrichten sind, dann userIds vergleichen */
    if (a.type === 'directMessage' && b.type === 'directMessage') return a.userId === b.userId;
    /** sonst unterschiedlicher Typ, also nicht gleich */
    if (a.type === 'newMessage' && b.type === 'newMessage') return true;
    return false;
  }
}
