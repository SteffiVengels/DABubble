import { Component, ElementRef, afterNextRender, inject, output } from '@angular/core';
import { Emoji } from '../../interfaces/emoji';
import { EMOJIS, getEmojiPath } from '../../emojis';

/**
 * Grid of emojis to choose from; reports the clicked emoji via emojiSelected.
 */
@Component({
  selector: 'app-emoji-picker',
  imports: [],
  templateUrl: './emoji-picker.html',
  styleUrl: './emoji-picker.scss',
})
export class EmojiPicker {
  private host: ElementRef<HTMLElement> = inject(ElementRef);

  emojis = EMOJIS;
  getEmojiPath = getEmojiPath;
  emojiSelected = output<Emoji>();

  /**
   * Positions the picker as soon as it is visible on the screen.
   */
  constructor() {
    afterNextRender(() => this.setCenterOffset());
  }

  /**
   * Calculates how far the screen center is from the picker's reference element and stores it as CSS variable --picker-left (only used on mobile in CSS).
   */
  private setCenterOffset() {
    const section = this.host.nativeElement.querySelector('section');
    if (!section) return;
    const parent = section.offsetParent;
    if (!parent) return;
    const parentLeft = parent.getBoundingClientRect().left + parent.clientLeft;
    const screenCenter = document.documentElement.clientWidth / 2;
    const offset = screenCenter - parentLeft;
    this.host.nativeElement.style.setProperty('--picker-left', offset + 'px');
  }
}
