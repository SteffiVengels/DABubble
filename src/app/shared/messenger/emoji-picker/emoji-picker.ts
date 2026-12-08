import { Component, ElementRef, afterNextRender, inject, output } from '@angular/core';
import { Emoji } from '../../interfaces/emoji';
import { EMOJIS, getEmojiPath } from '../../emojis';

@Component({
  selector: 'app-emoji-picker',
  imports: [],
  templateUrl: './emoji-picker.html',
  styleUrl: './emoji-picker.scss',
})
export class EmojiPicker {
  /** emojis = Liste aller Emojis für den Picker, Start: EMOJIS */
  emojis = EMOJIS;
  /** getEmojiPath = Funktion, die aus dem Code den Bildpfad baut */
  getEmojiPath = getEmojiPath;
  /** emojiSelected = meldet nach außen, welches Emoji geklickt wurde */
  emojiSelected = output<Emoji>();
  /** host = das eigene <app-emoji-picker>-Element im DOM */
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    /** nach dem ersten Anzeigen: Position für die waagerechte Mitte berechnen */
    afterNextRender(() => this.setCenterOffset());
  }

  /**
   * Berechnet, wie weit die Bildschirmmitte vom Bezugs-Element des Pickers entfernt ist, und speichert das als CSS-Variable --picker-left (wird nur auf dem Handy im CSS genutzt).
   * Calculates how far the screen center is from the picker's reference element and stores it as CSS variable --picker-left (only used on mobile in CSS).
   */
  private setCenterOffset() {
    /** section = das Picker-Feld (absolut positioniert) */
    const section = this.host.nativeElement.querySelector('section');
    /** parent = Element, an dem sich das Picker-Feld ausrichtet (nächstes positioniertes Eltern-Element) */
    const parent = section?.offsetParent;
    /** wenn (kein Bezugs-Element gefunden) dann beende Funktion */
    if (!parent) return;
    /** parentLeft = linker Innenrand vom Bezugs-Element, gemessen vom linken Bildschirmrand */
    const parentLeft = parent.getBoundingClientRect().left + parent.clientLeft;
    /** screenCenter = halbe Bildschirmbreite (ohne Scrollbar) */
    const screenCenter = document.documentElement.clientWidth / 2;
    /** --picker-left = Abstand von (Bezugs-Element links) bis (Bildschirmmitte) in px */
    this.host.nativeElement.style.setProperty('--picker-left', `${screenCenter - parentLeft}px`);
  }
}
