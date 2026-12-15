import { Component, inject } from '@angular/core';
import { Supabase } from '../../../supabase';
import { ChatState } from '../../../chat-state';
import { CreateChannelDialog } from './create-channel-dialog/create-channel-dialog';
import { SearchBar } from '../search-bar/search-bar';
import { Unread } from '../../../unread';
import { StatusDot } from '../status-dot/status-dot';

@Component({
  selector: 'app-workspace-menu',
  imports: [CreateChannelDialog, SearchBar, StatusDot],
  templateUrl: './workspace-menu.html',
  styleUrl: './workspace-menu.scss',
})
export class WorkspaceMenu {
  /** supabase = Supabase Service */
  supabase = inject(Supabase);
  /** chatState = ChatState Service (welcher Chat offen ist) */
  chatState = inject(ChatState);
  /** unread = Unread Service (Ungelesen-Zahlen, markiert offene Chats automatisch als gelesen) */
  unread = inject(Unread);
}
