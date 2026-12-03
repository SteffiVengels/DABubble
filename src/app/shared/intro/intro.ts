import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-intro',
  templateUrl: './intro.html',
  styleUrl: './intro.scss',
})
export class Intro {
  /** target = das echte Logo im Layout, zu dem das Intro-Logo hinfliegt, Start: undefined */
  target = input<HTMLElement>();

  /** finished = Ereignis an die Eltern-Komponente, wenn die Animation fertig ist */
  finished = output<void>();

  /** endTop = Abstand von oben, an dem das Intro-Logo landet (z. B. '120px'), Start: null (CSS nimmt dann den Randabstand) */
  endTop = signal<string | null>(null);

  /**
   * Misst beim Start der Flug-Animation, wo das echte Logo steht.
   * Measures where the real logo is when the move animation starts.
   */
  onMoveStart(event: AnimationEvent) {
    /** wenn (Animation kommt von einem Kind-Element, nicht vom Logo selbst) dann beende Funktion */
    if (event.target !== event.currentTarget) return;
    /** logo = das echte Logo aus dem Layout */
    const logo = this.target();
    /** wenn (kein Logo übergeben) dann beende Funktion */
    if (!logo) return;
    /** endTop = Abstand des echten Logos vom oberen Bildschirmrand in px */
    this.endTop.set(`${logo.getBoundingClientRect().top}px`);
  }

  /**
   * Wird aufgerufen, wenn die letzte Animation (Hintergrund ausblenden) endet.
   * Called when the last animation (background fade-out) has ended.
   */
  onAnimationEnd() {
    /** sende Ereignis "fertig" an die Eltern-Komponente */
    this.finished.emit();
  }
}
