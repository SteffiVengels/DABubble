import { Injectable, inject } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient } from './supabase-client';
import { Supabase } from './supabase';
import { Presence } from './presence';
import { Auth } from './auth';
import { MessageToast } from './message-toast';
import { Message } from './shared/interfaces/message';

/**
 * Reacts to login, logout and account switches: loads the data, starts Realtime and the online status.
 */
@Injectable({
  providedIn: 'root',
})
export class Session {
  private supabase = inject(Supabase);
  private presence = inject(Presence);
  private auth = inject(Auth);
  private messageToast = inject(MessageToast);

  private usersRealtime: RealtimeChannel | undefined;
  private channelsRealtime: RealtimeChannel | undefined;
  private messagesRealtime: RealtimeChannel | undefined;
  private loadedForUserId: string | null = null;

  /**
   * Listens for login and logout.
   */
  constructor() {
    supabaseClient.auth.onAuthStateChange((event, session) => {
      let userId: string | null = null;
      if (session) userId = session.user.id;
      this.supabase.currentUserId.set(userId);
      setTimeout(() => this.onUserChanged(userId));
    });
  }

  /**
   * Removes all Realtime subscriptions when the service is destroyed.
   */
  ngOnDestroy() {
    this.stopRealtime();
  }

  /**
   * Reloads all data and restarts presence whenever the signed-in user changes (login, logout, account switch).
   * @param userId - ID of the signed-in user, or null if nobody is signed in
   */
  private async onUserChanged(userId: string | null) {
    if (userId === this.loadedForUserId) return;
    this.loadedForUserId = userId;
    await this.stopRealtime();
    if (userId) {
      await this.auth.ensureGoogleProfile();
      this.startRealtime();
      this.supabase.loadAllData();
    } else {
      this.supabase.clearAllData();
    }
    await this.presence.leave();
    if (userId) this.presence.join(userId);
  }

  /**
   * Starts all Realtime subscriptions.
   */
  private startRealtime() {
    this.subscribeToUsers();
    this.subscribeToChannels();
    this.subscribeToMessages();
  }

  /**
   * Listens for changes to the users table via Realtime and reloads the user list when one occurs.
   */
  private subscribeToUsers() {
    this.usersRealtime = supabaseClient.channel('users');
    this.usersRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => this.supabase.getUsers());
    this.usersRealtime.subscribe((status, error) => this.logRealtimeError(status, error));
  }

  /**
   * Listens for changes to channels and channel_members via Realtime and reloads the channels when one occurs.
   */
  private subscribeToChannels() {
    this.channelsRealtime = supabaseClient.channel('channels');
    this.channelsRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'channels' }, () => this.supabase.getChannels());
    this.channelsRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'channel_members' }, () => this.supabase.getChannels());
    this.channelsRealtime.subscribe((status, error) => this.logRealtimeError(status, error));
  }

  /**
   * Listens for changes to messages, direct_conversations and reactions via Realtime and reloads the matching list.
   * New messages are also passed on to the message toast.
   */
  private subscribeToMessages() {
    this.messagesRealtime = supabaseClient.channel('messages');
    this.messagesRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => this.supabase.getMessages());
    this.messagesRealtime.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => this.messageToast.onNewMessage(payload.new as Message));
    this.messagesRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'direct_conversations' }, () => this.supabase.getConversations());
    this.messagesRealtime.on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, () => this.supabase.getReactions());
    this.messagesRealtime.subscribe((status, error) => this.logRealtimeError(status, error));
  }

  /**
   * Logs an error of a Realtime subscription.
   * @param status - status of the subscription
   * @param error - error, if any
   */
  private logRealtimeError(status: string, error: Error | undefined) {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      console.error(status, error);
    }
  }

  /**
   * Removes the Realtime subscriptions for the users, channels and messages tables.
   */
  private async stopRealtime() {
    if (this.usersRealtime) await supabaseClient.removeChannel(this.usersRealtime);
    if (this.channelsRealtime) await supabaseClient.removeChannel(this.channelsRealtime);
    if (this.messagesRealtime) await supabaseClient.removeChannel(this.messagesRealtime);
    this.usersRealtime = undefined;
    this.channelsRealtime = undefined;
    this.messagesRealtime = undefined;
  }
}
