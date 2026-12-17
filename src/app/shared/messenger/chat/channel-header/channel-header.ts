import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Supabase } from '../../../../supabase';
import { ChannelActions } from '../../../../channel-actions';
import { ChatState } from '../../../../chat-state';
import { Search } from '../../../../search';
import { Channel } from '../../../interfaces/channel';
import { User } from '../../../interfaces/user';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Header of a channel with the panels "edit channel", "members" and "add people".
 */
@Component({
  selector: 'app-channel-header',
  imports: [StatusDot],
  templateUrl: './channel-header.html',
  styleUrl: './channel-header.scss',
})
export class ChannelHeader {
  supabase = inject(Supabase);
  channelActions = inject(ChannelActions);
  chatState = inject(ChatState);
  search = inject(Search);

  channel = input.required<Channel>();
  showProfile = output<User>();

  openPanel = signal<'editChannel' | 'showMembers' | 'addMembers' | null>(null);
  addMembersAsSheet = signal(false);
  selectedUsers = signal<User[]>([]);
  memberSearch = signal('');

  editingChannelName = signal(false);
  channelNameInput = signal('');
  nameError = signal('');

  editingChannelDescription = signal(false);
  channelDescriptionInput = signal('');
  descriptionError = signal('');

  isSaving = signal(false);
  maxVisibleAvatars = 3;

  channelMembers = computed(() => {
    const memberIds = this.channel().memberIds;
    return this.supabase.users().filter(user => memberIds.includes(user.id));
  });

  visibleMembers = computed(() => this.channelMembers().slice(0, this.maxVisibleAvatars));

  filteredUsers = computed(() => {
    const term = this.memberSearch().trim().toLowerCase();
    const memberIds = this.channel().memberIds;
    const result: User[] = [];
    for (const user of this.supabase.directMessageUsers()) {
      if (memberIds.includes(user.id)) continue;
      if (this.isSelected(user)) continue;
      if (user.name.toLowerCase().includes(term)) result.push(user);
    }
    return result;
  });

  /**
   * Checks whether a user is already in the selection.
   * @param user - user to check
   * @returns true if the user is selected
   */
  isSelected(user: User) {
    for (const selected of this.selectedUsers()) {
      if (selected.id === user.id) return true;
    }
    return false;
  }

  /**
   * Click on the person icon in the header: on mobile/tablet the member list first, on desktop "add people" directly.
   */
  openMembersOrAdd() {
    const isSmallScreen = window.matchMedia('(max-width: 1024px)').matches;
    if (isSmallScreen) {
      this.openPanel.set('showMembers');
      return;
    }
    this.openAddMembers(false);
  }

  /**
   * Opens "add people" and remembers whether it should slide in from the bottom on mobile/tablet.
   * @param asSheet - true if opened from "edit channel"
   */
  openAddMembers(asSheet: boolean) {
    this.addMembersAsSheet.set(asSheet);
    this.openPanel.set('addMembers');
  }

  /**
   * Looks up the name for a user ID.
   * @param userId - ID of the user to look up
   * @returns the user's name, otherwise 'Unbekannt'
   */
  getUserName(userId: string) {
    return this.supabase.getUserName(userId);
  }

  /**
   * Stores the search text from the input field.
   * @param event - input event from the search field
   */
  onMemberSearch(event: Event) {
    const inputField = event.target as HTMLInputElement;
    this.memberSearch.set(inputField.value);
  }

  /**
   * Adds a user to the selection, clears the search field and puts the focus back into it.
   * @param user - selected user
   * @param searchInput - search field that gets the focus again
   */
  addUser(user: User, searchInput: HTMLInputElement) {
    this.selectedUsers.set([...this.selectedUsers(), user]);
    this.memberSearch.set('');
    searchInput.focus();
  }

  /**
   * Removes a user from the selection.
   * @param user - user to remove
   */
  removeUser(user: User) {
    this.selectedUsers.set(this.selectedUsers().filter(selected => selected.id !== user.id));
  }

  /**
   * Saves the new channel name to Supabase and ends edit mode.
   */
  async saveChannelName() {
    const name = this.channelNameInput().trim();
    if (!name) return;
    this.nameError.set('');
    if (this.search.isChannelNameTaken(name, this.channel().id)) {
      this.nameError.set('Einen Channel mit diesem Namen gibt es schon.');
      return;
    }
    const success = await this.channelActions.updateChannel(this.channel().id, { name: name });
    if (success) this.editingChannelName.set(false);
    else this.nameError.set('Der Name konnte nicht gespeichert werden. Bitte versuche es erneut.');
  }

  /**
   * Saves the new channel description to Supabase and ends edit mode.
   */
  async saveChannelDescription() {
    const description = this.channelDescriptionInput().trim();
    if (!description) return;
    const success = await this.channelActions.updateChannel(this.channel().id, { description: description });
    if (success) {
      this.descriptionError.set('');
      this.editingChannelDescription.set(false);
    } else {
      this.descriptionError.set('Die Beschreibung konnte nicht gespeichert werden. Bitte versuche es erneut.');
    }
  }

  /**
   * Removes the logged-in user from the channel and closes the chat.
   */
  async leaveChannel() {
    const success = await this.channelActions.leaveChannel(this.channel().id);
    if (!success) return;
    this.openPanel.set(null);
    this.chatState.activeChat.set(null);
    this.chatState.showWorkspace();
  }

  /**
   * Adds the selected users to the channel and then closes the panel.
   */
  async addUsersToChannel() {
    const userIds: string[] = [];
    for (const user of this.selectedUsers()) {
      userIds.push(user.id);
    }
    if (userIds.length === 0) return;
    this.isSaving.set(true);
    const success = await this.channelActions.addChannelMembers(this.channel().id, userIds);
    this.isSaving.set(false);
    if (!success) return;
    this.selectedUsers.set([]);
    this.memberSearch.set('');
    this.openPanel.set(null);
  }
}
