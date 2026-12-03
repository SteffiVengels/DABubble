import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { Intro } from '../../intro/intro';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, Intro],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  /** router = Angular Router */
  private router = inject(Router);

  /** showIntro = Signal, ob das Intro gezeigt wird, Start: true, wenn (noch nicht gesehen und Bewegung erlaubt) */
  showIntro = signal(this.shouldShowIntro());

  /** isLogInPage = Signal, ob gerade die Login-Seite offen ist */
  isLogInPage = toSignal(
    /** höre auf alle Router-Ereignisse */
    this.router.events.pipe(
      /** behalte nur Ereignisse, wenn (Navigation ist fertig) */
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      /** wandle um in: true, wenn (URL beginnt mit /auth/login), sonst false */
      map(() => this.router.url.startsWith('/auth/login'))
    ),
    /** Startwert: true, wenn (aktuelle URL beginnt mit /auth/login), sonst false */
    { initialValue: this.router.url.startsWith('/auth/login') }
  );

  /**
   * Prüft, ob das Intro gezeigt werden soll (nur einmal pro Sitzung, nicht bei reduzierter Bewegung).
   * Checks whether the intro should be shown (once per session, not with reduced motion).
   */
  private shouldShowIntro(): boolean {
    /** alreadySeen = true, wenn (im sessionStorage steht schon 'introShown') */
    const alreadySeen = sessionStorage.getItem('introShown') === 'true';
    /** reducedMotion = true, wenn (Nutzer hat im System "Bewegung reduzieren" an) */
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /** gib true zurück, wenn (nicht gesehen und keine reduzierte Bewegung) */
    return !alreadySeen && !reducedMotion;
  }

  /**
   * Blendet das Intro aus und merkt sich, dass es gesehen wurde.
   * Hides the intro and remembers that it has been seen.
   */
  onIntroFinished() {
    /** speichere im sessionStorage: introShown = true */
    sessionStorage.setItem('introShown', 'true');
    /** showIntro = false -> Intro verschwindet aus dem DOM */
    this.showIntro.set(false);
  }
}
