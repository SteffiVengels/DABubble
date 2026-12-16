import { Injectable, signal, computed, inject } from '@angular/core';
import { supabaseClient } from './supabase-client';
import { GUEST_EMAIL, WELCOME_CHANNEL_ID } from './app-constants';
import { Presence } from './presence';
import { User } from './shared/interfaces/user';
import { Channel, ChannelRow } from './shared/interfaces/channel';
import { Message } from './shared/interfaces/message';
import { DirectConversations } from './shared/interfaces/direct-conversations';
import { Reaction } from './shared/interfaces/reaction';
import { LastRead } from './shared/interfaces/last-read';

/**
 * Holds all loaded data (users, channels, messages, ...) and offers helpers to read and update it.
 */
@Injectable({
  providedIn: 'root',
})
export class Supabase {
  private presence = inject(Presence);

  guestEmail = GUEST_EMAIL;
  welcomeChannelId = WELCOME_CHANNEL_ID;

  users = signal<User[]>([]);
  currentUserId = signal<string | null>(null);
  channels = signal<Channel[]>([]);
  messages = signal<Message[]>([]);
  reactions = signal<Reaction[]>([]);
  directConversations = signal<DirectConversations[]>([]);
  lastReads = signal<LastRead[]>([]);
  lastReadsLoaded = signal(false);

  currentUser = computed(() => {
    const myId = this.currentUserId();
    if (!myId) return null;
    return this.getUserById(myId);
  });

  directMessageUsers = computed(() => {
    const result: User[] = [];
    for (const user of this.users()) {
      if (this.isVisibleForDirectMessages(user)) result.push(user);
    }
    return result;
  });

  myChannels = computed(() => {
    const myId = this.currentUserId();
    const result: Channel[] = [];
    for (const channel of this.channels()) {
      if (myId && channel.memberIds.includes(myId)) result.push(channel);
    }
    return result;
  });

  /**
   * Checks whether a user should appear in the list of people for direct messages.
   * The guest only appears for themselves or while they are online.
   * @param user - user to check
   * @returns true if the user should be shown
   */
  private isVisibleForDirectMessages(user: User) {
    if (user.email !== this.guestEmail) return true;
    if (user.id === this.currentUserId()) return true;
    return this.presence.isOnline(user.id);
  }

  /**
   * Looks up a user in the loaded list.
   * @param userId - ID of the user
   * @returns the user, otherwise null
   */
  getUserById(userId: string) {
    for (const user of this.users()) {
      if (user.id === userId) return user;
    }
    return null;
  }

  /**
   * Looks up the name of a user in the loaded list.
   * @param userId - ID of the user
   * @returns the user's name, otherwise 'Unbekannt'
   */
  getUserName(userId: string) {
    const user = this.getUserById(userId);
    if (!user) return 'Unbekannt';
    return user.name;
  }

  /**
   * Looks up a channel in the loaded list.
   * @param channelId - ID of the channel
   * @returns the channel, otherwise null
   */
  getChannelById(channelId: number) {
    for (const channel of this.channels()) {
      if (channel.id === channelId) return channel;
    }
    return null;
  }

  /**
   * Looks up the direct conversation between the signed-in user and another user in the loaded list.
   * @param otherUserId - ID of the conversation partner
   * @returns the conversation, or undefined if none exists yet
   */
  findConversation(otherUserId: string) {
    const myId = this.currentUserId();
    for (const conversation of this.directConversations()) {
      const startedByMe = conversation.user1_id === myId && conversation.user2_id === otherUserId;
      const startedByOther = conversation.user1_id === otherUserId && conversation.user2_id === myId;
      if (startedByMe || startedByOther) return conversation;
    }
    return undefined;
  }

  /**
   * Looks up the read entry of a chat in the loaded list.
   * @param channelId - ID of the channel, or null for a direct message
   * @param conversationId - ID of the conversation, or null for a channel
   * @returns the entry, otherwise null
   */
  findLastRead(channelId: number | null, conversationId: number | null) {
    for (const read of this.lastReads()) {
      if (read.channel_id === channelId && read.conversation_id === conversationId) return read;
    }
    return null;
  }

  /**
   * Loads all lists from the database.
   */
  loadAllData() {
    this.getUsers();
    this.getChannels();
    this.getMessages();
    this.getConversations();
    this.getReactions();
    this.getLastReads();
  }

  /**
   * Empties all loaded lists (after logout).
   */
  clearAllData() {
    this.users.set([]);
    this.channels.set([]);
    this.messages.set([]);
    this.directConversations.set([]);
    this.reactions.set([]);
    this.lastReads.set([]);
    this.lastReadsLoaded.set(false);
  }

  /**
   * Loads all users from the database and stores them in the users signal.
   */
  async getUsers() {
    const result = await supabaseClient.from('users').select();
    if (!result.data) {
      console.error('Error fetching users:', result.error);
      return;
    }
    this.users.set(result.data);
  }

  /**
   * Loads all channels including their members and stores them in the channels signal.
   */
  async getChannels() {
    const result = await supabaseClient.from('channels').select('*, channel_members(user_id)').order('id');
    if (!result.data) {
      console.error('Error fetching channels:', result.error);
      return;
    }
    const channels: Channel[] = [];
    for (const row of result.data) {
      channels.push(this.toChannel(row));
    }
    this.channels.set(channels);
  }

  /**
   * Turns a row from the channels table into a Channel with a simple list of member IDs.
   * @param row - row with the nested channel_members
   * @returns the channel
   */
  private toChannel(row: ChannelRow): Channel {
    const memberIds: string[] = [];
    for (const member of row.channel_members) {
      memberIds.push(member.user_id);
    }
    return {
      id: row.id,
      created_at: row.created_at,
      name: row.name,
      description: row.description,
      created_by: row.created_by,
      memberIds: memberIds,
    };
  }

  /**
   * Loads all messages the user is allowed to see and stores them in the messages signal.
   */
  async getMessages() {
    const result = await supabaseClient.from('messages').select().order('created_at');
    if (!result.data) {
      console.error('Error fetching messages:', result.error);
      return;
    }
    this.messages.set(result.data);
  }

  /**
   * Loads all of the user's direct conversations and stores them in the directConversations signal.
   */
  async getConversations() {
    const result = await supabaseClient.from('direct_conversations').select().order('created_at');
    if (!result.data) {
      console.error('Error fetching conversations:', result.error);
      return;
    }
    this.directConversations.set(result.data);
  }

  /**
   * Loads all reactions and stores them in the reactions signal.
   */
  async getReactions() {
    const result = await supabaseClient.from('reactions').select().order('created_at');
    if (!result.data) {
      console.error('Error fetching reactions:', result.error);
      return;
    }
    this.reactions.set(result.data);
  }

  /**
   * Loads up to when the signed-in user has read which chat and stores it in the lastReads signal.
   */
  async getLastReads() {
    const result = await supabaseClient.from('last_reads').select();
    if (!result.data) {
      console.error('Error fetching last reads:', result.error);
      return;
    }
    this.lastReads.set(result.data);
    this.lastReadsLoaded.set(true);
  }

  /**
   * Replaces one user in the users signal with a changed copy.
   * @param changedUser - the changed user (same id as the old one)
   */
  replaceUser(changedUser: User) {
    const updatedUsers: User[] = [];
    for (const user of this.users()) {
      if (user.id === changedUser.id) updatedUsers.push(changedUser);
      else updatedUsers.push(user);
    }
    this.users.set(updatedUsers);
  }

  /**
   * Replaces one channel in the channels signal with a changed copy.
   * @param changedChannel - the changed channel (same id as the old one)
   */
  replaceChannel(changedChannel: Channel) {
    const updatedChannels: Channel[] = [];
    for (const channel of this.channels()) {
      if (channel.id === changedChannel.id) updatedChannels.push(changedChannel);
      else updatedChannels.push(channel);
    }
    this.channels.set(updatedChannels);
  }

  /**
   * Replaces one message in the messages signal with a changed copy.
   * @param changedMessage - the changed message (same id as the old one)
   */
  replaceMessage(changedMessage: Message) {
    const updatedMessages: Message[] = [];
    for (const message of this.messages()) {
      if (message.id === changedMessage.id) updatedMessages.push(changedMessage);
      else updatedMessages.push(message);
    }
    this.messages.set(updatedMessages);
  }

  /**
   * Replaces the read entry of a chat in the lastReads signal (or adds it if it is new).
   * @param newRead - the new read entry
   */
  replaceLastRead(newRead: LastRead) {
    const updatedReads: LastRead[] = [];
    for (const read of this.lastReads()) {
      const isSameChat = read.channel_id === newRead.channel_id && read.conversation_id === newRead.conversation_id;
      if (!isSameChat) updatedReads.push(read);
    }
    updatedReads.push(newRead);
    this.lastReads.set(updatedReads);
  }
}
