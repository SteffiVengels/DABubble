import { Component, computed, inject, input } from '@angular/core';
import { Supabase } from '../../../supabase';
import { statusLabels } from '../../interfaces/user-status';

/**
 * Farbiger Punkt für den Online-Status eines Users (grün = aktiv, orange = abwesend, grau = offline).
 * Coloured dot for a user's online status (green = active, orange = away, grey = offline).
 * Sitzt normalerweise unten rechts am Profilbild (Eltern-Element braucht position: relative).
 * Usually sits at the bottom right of the profile picture (parent element needs position: relative).
 */
@Component({
  selector: 'app-status-dot',
  imports: [],
  templateUrl: './status-dot.html',
  styleUrl: './status-dot.scss',
})
export class StatusDot {
  /** supabase = Supabase Service (liefert den Status) */
  private supabase = inject(Supabase);

  /** userId = ID vom User, dessen Status gezeigt wird (Pflicht-Input) */
  userId = input.required<string>();
  /** big = ob der größere Punkt gezeigt wird (Header, eigenes Profil), Start: false */
  big = input(false);
  /** inline = ob der Punkt normal im Text steht statt unten rechts am Profilbild (Profil-Dialoge), Start: false */
  inline = input(false);

  /** status = aktueller Status vom User ('online', 'away' oder 'offline') */
  status = computed(() => this.supabase.getStatus(this.userId()));
  /** label = deutscher Text zum Status (für Tooltip und Screenreader) */
  label = computed(() => statusLabels[this.status()]);
}
