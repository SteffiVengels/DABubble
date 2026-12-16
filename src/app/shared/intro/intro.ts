import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-intro',
  templateUrl: './intro.html',
  styleUrl: './intro.scss',
})
export class Intro {
  target = input<HTMLElement>();

  finished = output<void>();

  endTop = signal<string | null>(null);

  /**
   * Measures where the real logo is when the move animation starts.
   */
  onMoveStart(event: AnimationEvent) {
    if (event.target !== event.currentTarget) return;
    const logo = this.target();
    if (!logo) return;
    const logoTop = logo.getBoundingClientRect().top;
    this.endTop.set(logoTop + 'px');
  }

  /**
   * Called when the last animation (background fade-out) has ended.
   */
  onAnimationEnd() {
    this.finished.emit();
  }
}
