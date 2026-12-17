import { Component, ElementRef, viewChild, signal, inject, computed } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Supabase } from '../../../../supabase';
import { ChannelActions } from '../../../../channel-actions';
import { Search } from '../../../../search';
import { User } from '../../../interfaces/user';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Dialog to create a new channel: step 1 name and description, step 2 choose the members.
 */
@Component({
  selector: 'app-create-channel-dialog',
  imports: [ReactiveFormsModule, StatusDot],
  templateUrl: './create-channel-dialog.html',
  styleUrl: './create-channel-dialog.scss',
})
export class CreateChannelDialog {
  supabase = inject(Supabase);
  channelActions = inject(ChannelActions);
  search = inject(Search);

  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  createChannelForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.minLength(3)]),
    description: new FormControl(''),
  });

  step = signal<'form' | 'members'>('form');
  memberMode = signal<'all' | 'specific'>('all');
  memberSearch = signal('');
  selectedUsers = signal<User[]>([]);
  isSaving = signal(false);
  saveError = signal(false);
  nameTaken = signal(false);

  filteredUsers = computed(() => {
    const term = this.memberSearch().trim().toLowerCase();
    const myId = this.supabase.currentUserId();
    const result: User[] = [];
    for (const user of this.supabase.directMessageUsers()) {
      if (user.id === myId) continue;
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
   * Returns the entered channel name without spaces at the edges.
   * @returns the channel name
   */
  getName() {
    const name = this.createChannelForm.controls.name.value;
    if (!name) return '';
    return name.trim();
  }

  /**
   * Returns the entered description without spaces at the edges, or null if it is empty.
   * @returns the description or null
   */
  getDescription() {
    const description = this.createChannelForm.controls.description.value;
    if (!description) return null;
    const trimmed = description.trim();
    if (trimmed === '') return null;
    return trimmed;
  }

  /**
   * Opens the dialog.
   */
  open() {
    this.dialog().nativeElement.showModal();
  }

  /**
   * Closes the dialog.
   */
  close() {
    this.dialog().nativeElement.close();
  }

  /**
   * Closes the dialog when the backdrop is clicked.
   * @param event - click event
   */
  closeOnBackdrop(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  /**
   * Switches to step 2 (add people) if the form is valid and the name is still free.
   */
  goToMembers() {
    if (this.createChannelForm.invalid) return;
    const taken = this.search.isChannelNameTaken(this.getName());
    this.nameTaken.set(taken);
    if (taken) return;
    this.step.set('members');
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
   * Collects the IDs of all members depending on the radio choice. The creator is always included.
   * @returns list of user IDs without duplicates
   */
  getMemberIds() {
    const ids: string[] = [];
    const myId = this.supabase.currentUserId();
    if (myId) ids.push(myId);
    let members = this.selectedUsers();
    if (this.memberMode() === 'all') members = this.getAllUsersExceptGuest();
    for (const user of members) {
      if (!ids.includes(user.id)) ids.push(user.id);
    }
    return ids;
  }

  /**
   * Collects all users except the guest account.
   * @returns list of users
   */
  getAllUsersExceptGuest() {
    const result: User[] = [];
    for (const user of this.supabase.users()) {
      if (user.email !== this.supabase.guestEmail) result.push(user);
    }
    return result;
  }

  /**
   * Saves the new channel with its members to Supabase and closes the dialog afterwards.
   */
  async createChannel() {
    if (this.createChannelForm.invalid || this.isSaving()) return;
    if (this.memberMode() === 'specific' && this.selectedUsers().length === 0) return;
    this.isSaving.set(true);
    this.saveError.set(false);
    const channelId = await this.channelActions.createChannel(this.getName(), this.getDescription(), this.getMemberIds());
    this.isSaving.set(false);
    if (channelId === null) {
      this.saveError.set(true);
      return;
    }
    this.close();
  }

  /**
   * Resets the dialog to its initial state (called when it closes).
   */
  reset() {
    this.step.set('form');
    this.createChannelForm.reset();
    this.memberMode.set('all');
    this.memberSearch.set('');
    this.selectedUsers.set([]);
    this.saveError.set(false);
    this.nameTaken.set(false);
  }
}
