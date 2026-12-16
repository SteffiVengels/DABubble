import { Component, inject, signal, viewChild } from '@angular/core';
import { WorkspaceMenu } from './workspace-menu/workspace-menu';
import { MainChat } from './main-chat/main-chat';
import { Threads } from './threads/threads';
import { ProfileDialog } from './profile-dialog/profile-dialog';
import { UserProfileDialog } from './user-profile-dialog/user-profile-dialog';
import { Supabase } from '../../supabase';
import { Auth } from '../../auth';
import { Router, RouterLink } from '@angular/router';
import { ChatState } from '../../chat-state';
import { User } from '../interfaces/user';
import { SearchBar } from './search-bar/search-bar';
import { StatusDot } from './status-dot/status-dot';
import { NewMessageToast } from './new-message-toast/new-message-toast';

/**
 * Messenger page: header, workspace menu, main chat, thread and the profile dialogs.
 */
@Component({
  selector: 'app-messenger',
  imports: [WorkspaceMenu, MainChat, Threads, ProfileDialog, UserProfileDialog, RouterLink, SearchBar, StatusDot, NewMessageToast],
  templateUrl: './messenger.html',
  styleUrl: './messenger.scss',
})
export class Messenger {
  supabase = inject(Supabase);
  auth = inject(Auth);
  router = inject(Router);
  chatState = inject(ChatState);

  isOpen = signal(true);

  userProfileDialog = viewChild.required(UserProfileDialog);
  ownChatProfileDialog = viewChild.required<ProfileDialog>('ownChatProfile');

  /**
   * Checks whether an open thread hides the workspace menu (only at laptop width or smaller).
   * @returns true if the thread hides the menu
   */
  threadHidesMenu() {
    const isLaptopOrSmaller = window.matchMedia('(max-width: 1600px)').matches;
    const threadIsOpen = this.chatState.activeThreadId() !== null;
    return isLaptopOrSmaller && threadIsOpen;
  }

  /**
   * Checks whether the workspace menu is actually visible (at laptop width an open thread hides it).
   * @returns true if the menu is visible
   */
  isMenuVisible() {
    if (this.threadHidesMenu()) return false;
    return this.isOpen();
  }

  /**
   * Opens/closes the workspace menu. At laptop width, opening it closes the thread.
   */
  toggleWorkspace() {
    if (this.threadHidesMenu()) {
      this.chatState.closeThread();
      this.isOpen.set(true);
      return;
    }
    this.isOpen.set(!this.isOpen());
  }

  /**
   * Opens a user's profile: your own (not guest) editable, all others read-only.
   * Called by main-chat and threads via (showProfile).
   * @param user - clicked user
   */
  showUserProfile(user: User) {
    if (this.isOwnEditableProfile(user)) {
      this.ownChatProfileDialog().open();
      return;
    }
    this.userProfileDialog().open(user);
  }

  /**
   * Checks whether the user is your own profile and not a guest.
   * @param user - user to check
   * @returns true if own editable profile
   */
  isOwnEditableProfile(user: User) {
    if (user.id !== this.supabase.currentUserId()) return false;
    return user.email !== this.supabase.guestEmail;
  }

  /**
   * Closes both profile dialogs and opens the direct message with the user.
   * @param userId - ID of the conversation partner
   */
  openMessage(userId: string) {
    this.userProfileDialog().close();
    this.ownChatProfileDialog().close();
    this.chatState.openDirectMessage(userId);
  }

  /**
   * Signs the user out, resets the chat to the welcome channel and redirects to the login.
   */
  async signOut() {
    await this.auth.signOut();
    this.chatState.activeChat.set({ type: 'channel', channelId: this.supabase.welcomeChannelId });
    this.chatState.showWorkspace();
    this.router.navigate(['/auth/login']);
  }

  /**
   * Closes a dialog when its backdrop is clicked.
   * @param event - click event
   * @param dialog - dialog to close
   */
  closeOnBackdrop(event: MouseEvent, dialog: HTMLDialogElement) {
    if (event.target === dialog) dialog.close();
  }
}
