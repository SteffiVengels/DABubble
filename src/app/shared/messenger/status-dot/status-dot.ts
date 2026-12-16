import { Component, computed, inject, input } from '@angular/core';
import { Presence } from '../../../presence';
import { statusLabels } from '../../interfaces/user-status';

/**
 * Coloured dot for a user's online status (green = active, orange = away, grey = offline).
 * Usually sits at the bottom right of the profile picture (parent element needs position: relative).
 */
@Component({
  selector: 'app-status-dot',
  imports: [],
  templateUrl: './status-dot.html',
  styleUrl: './status-dot.scss',
})
export class StatusDot {
  private presence = inject(Presence);

  userId = input.required<string>();
  big = input(false);
  inline = input(false);

  status = computed(() => this.presence.getStatus(this.userId()));

  label = computed(() => statusLabels[this.status()]);
}
