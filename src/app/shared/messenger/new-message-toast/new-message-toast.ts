import { Component, inject } from '@angular/core';
import { MessageToast } from '../../../message-toast';

/**
 * Small toast at the bottom of the messenger that announces a new message.
 */
@Component({
  selector: 'app-new-message-toast',
  imports: [],
  templateUrl: './new-message-toast.html',
  styleUrl: './new-message-toast.scss',
})
export class NewMessageToast {
  messageToast = inject(MessageToast);
}
