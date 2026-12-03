import { Component, output } from '@angular/core';

@Component({
  selector: 'app-intro',
  templateUrl: './intro.html',
  styleUrl: './intro.scss',
})
export class Intro {
  /** finished = Ereignis an die Eltern-Komponente, wenn die Animation fertig ist */
  finished = output<void>();

  /**
   * Wird aufgerufen, wenn die letzte Animation (Hintergrund ausblenden) endet.
   * Called when the last animation (background fade-out) has ended.
   */
  onAnimationEnd() {
    /** sende Ereignis "fertig" an die Eltern-Komponente */
    this.finished.emit();
  }
}
