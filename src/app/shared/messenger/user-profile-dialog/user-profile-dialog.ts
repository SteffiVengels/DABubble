import { Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { Supabase } from '../../../supabase';
import { Presence } from '../../../presence';
import { User } from '../../interfaces/user';
import { StatusDot } from '../status-dot/status-dot';
import { statusLabels } from '../../interfaces/user-status';

/**
 * Profile dialog for OTHER users (read-only, with a "message" button).
 * Your own profile with editing is still <app-profile-dialog>.
 */
@Component({
  selector: 'app-user-profile-dialog',
  imports: [StatusDot],
  templateUrl: './user-profile-dialog.html',
  styleUrl: './user-profile-dialog.scss',
})
export class UserProfileDialog {
  statusLabels = statusLabels;
  supabase = inject(Supabase);
  presence = inject(Presence);

  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  selectedUser = signal<User | null>(null);

  messageClick = output<string>();

  /**
   * Shows a user's profile in the dialog.
   * @param user - user whose profile is shown
   */
  open(user: User) {
    this.selectedUser.set(user);
    this.dialog().nativeElement.showModal();
  }

  /**
   * Closes the profile dialog.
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
}
