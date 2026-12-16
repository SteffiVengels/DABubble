import { Injectable, signal } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient } from './supabase-client';
import { UserStatus } from './shared/interfaces/user-status';

/**
 * Knows who is online or away and sends the own status ('online' / 'away') to the other users.
 */
@Injectable({
  providedIn: 'root',
})
export class Presence {
  onlineUserIds = signal<Set<string>>(new Set());
  awayUserIds = signal<Set<string>>(new Set());

  private channel: RealtimeChannel | undefined;
  private joined = false;
  private myStatus: 'online' | 'away' = 'online';
  private idleTimer = 0;
  private awayAfterMs = 5 * 60 * 1000;

  /**
   * Starts watching the own activity right away.
   */
  constructor() {
    this.startAwayDetection();
  }

  /**
   * Joins the presence channel, marks the user as online and keeps the lists up to date.
   * @param userId - ID of the signed-in user, used as the presence key
   */
  join(userId: string) {
    this.channel = supabaseClient.channel('online-users', {
      config: { presence: { key: userId } },
    });
    this.channel.on('presence', { event: 'sync' }, () => this.updateState());
    this.channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        this.joined = true;
        await this.track();
      }
    });
  }

  /**
   * Leaves the presence channel and clears the lists of online and away users.
   */
  async leave() {
    if (!this.channel) return;
    const channel = this.channel;
    this.channel = undefined;
    this.joined = false;
    this.onlineUserIds.set(new Set());
    this.awayUserIds.set(new Set());
    await supabaseClient.removeChannel(channel);
  }

  /**
   * Checks whether a user is currently online.
   * @param userId - ID of the user
   * @returns true if the user is online, otherwise false
   */
  isOnline(userId: string) {
    return this.onlineUserIds().has(userId);
  }

  /**
   * Returns a user's status: 'online', 'away' or 'offline'.
   * @param userId - ID of the user
   * @returns the user's status
   */
  getStatus(userId: string): UserStatus {
    if (!this.isOnline(userId)) return 'offline';
    if (this.awayUserIds().has(userId)) return 'away';
    return 'online';
  }

  /**
   * Reads the presence list: who is there, and who of them is away in all open tabs.
   */
  private updateState() {
    if (!this.channel) return;
    const state = this.channel.presenceState<{ status?: string }>();
    const onlineIds = new Set<string>();
    const awayIds = new Set<string>();
    for (const userId in state) {
      onlineIds.add(userId);
      if (this.isAwayInAllTabs(state[userId])) awayIds.add(userId);
    }
    this.onlineUserIds.set(onlineIds);
    this.awayUserIds.set(awayIds);
  }

  /**
   * Checks whether every open tab of a user reports the status 'away'.
   * @param tabs - one presence entry per open tab
   * @returns true if all tabs are away
   */
  private isAwayInAllTabs(tabs: { status?: string }[]) {
    for (const tab of tabs) {
      if (tab.status !== 'away') return false;
    }
    return true;
  }

  /**
   * Sends my current status to the presence channel (only if it is connected).
   */
  private async track() {
    if (!this.channel || !this.joined) return;
    await this.channel.track({ online_at: new Date().toISOString(), status: this.myStatus });
  }

  /**
   * Listens for tab changes and mouse/keyboard to switch the own status between 'online' and 'away'.
   */
  private startAwayDetection() {
    document.addEventListener('visibilitychange', () => this.onActivity());
    const eventNames = ['mousemove', 'keydown', 'click', 'touchstart'];
    for (const eventName of eventNames) {
      document.addEventListener(eventName, () => this.onActivity(), { passive: true });
    }
    this.onActivity();
  }

  /**
   * Reacts to activity: hidden tab = away, otherwise online and restart the timer until "away".
   */
  private onActivity() {
    window.clearTimeout(this.idleTimer);
    if (document.hidden) {
      this.setMyStatus('away');
      return;
    }
    this.setMyStatus('online');
    this.idleTimer = window.setTimeout(() => this.setMyStatus('away'), this.awayAfterMs);
  }

  /**
   * Sets the own status and only sends it again if it really changed.
   * @param status - new status
   */
  private setMyStatus(status: 'online' | 'away') {
    if (this.myStatus === status) return;
    this.myStatus = status;
    this.track();
  }
}
