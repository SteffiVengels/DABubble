import { Component, inject, input, output } from '@angular/core';
import { Supabase } from '../../../../supabase';
import { User } from '../../../interfaces/user';
import { StatusDot } from '../../status-dot/status-dot';

/**
 * Header of a direct message (avatar, online status and name of the conversation partner).
 */
@Component({
  selector: 'app-dm-header',
  imports: [StatusDot],
  templateUrl: './dm-header.html',
  styleUrl: './dm-header.scss',
})
export class DmHeader {
  supabase = inject(Supabase);

  user = input.required<User>();

  showProfile = output<User>();
}
