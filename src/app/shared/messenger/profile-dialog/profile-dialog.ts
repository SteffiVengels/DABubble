import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Supabase } from '../../../supabase';
import { Presence } from '../../../presence';
import { ProfileActions } from '../../../profile-actions';
import { StatusDot } from '../status-dot/status-dot';
import { statusLabels } from '../../interfaces/user-status';

@Component({
  selector: 'app-profile-dialog',
  imports: [StatusDot],
  templateUrl: './profile-dialog.html',
  styleUrl: './profile-dialog.scss',
})
export class ProfileDialog {
  statusLabels = statusLabels;
  supabase = inject(Supabase);
  presence = inject(Presence);
  profileActions = inject(ProfileActions);
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  centered = input(false);
  showMessageButton = input(false);
  messageClick = output();
  changeName = signal(false);
  changeAvatar = signal(false);
  editName = signal('');
  editAvatar = signal('');
  avatars = [
    '/img/women2.png', '/img/men1.png', '/img/men2.png',
    '/img/men3.png', '/img/women1.png', '/img/men4.png',
  ];

  /**
   * Opens the profile dialog.
   */
  open() {
    this.dialog().nativeElement.showModal();
  }

  /**
   * Closes the profile dialog.
   */
  close() {
    this.dialog().nativeElement.close();
  }

  /**
   * Resets edit mode (called when the dialog closes).
   */
  resetEditMode() {
    this.changeName.set(false);
    this.changeAvatar.set(false);
  }

  /**
   * Closes the dialog when the backdrop is clicked.
   * @param event - click event
   */
  closeOnBackdrop(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  /**
   * Saves the new name and closes the dialog.
   */
  async saveName() {
    const name = this.editName().trim();
    const user = this.supabase.currentUser();
    if (!user || !name) return;
    const success = await this.profileActions.updateUserName(user.id, name);
    if (success) this.close();
  }

  /**
   * Saves the new avatar and closes the dialog.
   */
  async saveAvatar() {
    const avatar = this.editAvatar();
    const user = this.supabase.currentUser();
    if (!user || !avatar) return;
    const success = await this.profileActions.updateUserAvatar(user.id, avatar);
    if (success) this.close();
  }
}
