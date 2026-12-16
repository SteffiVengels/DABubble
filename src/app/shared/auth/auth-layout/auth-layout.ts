import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { Intro } from '../../intro/intro';

/**
 * Frame of all login pages (login, sign-up, password reset) with the intro animation.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, Intro],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  private router = inject(Router);
  private routerSubscription: Subscription;

  showIntro = signal(this.shouldShowIntro());
  isLogInPage = signal(this.isOnLogInPage());

  /**
   * Updates isLogInPage after every finished navigation.
   */
  constructor() {
    this.routerSubscription = this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.isLogInPage.set(this.isOnLogInPage());
      }
    });
  }

  /**
   * Stops listening to the router when the layout is destroyed.
   */
  ngOnDestroy() {
    this.routerSubscription.unsubscribe();
  }

  /**
   * Checks whether the login page is currently open.
   * @returns true if the URL starts with /auth/login
   */
  private isOnLogInPage() {
    return this.router.url.startsWith('/auth/login');
  }

  /**
   * Checks whether the intro should be shown (once per session, not with reduced motion).
   * @returns true if the intro should be shown
   */
  private shouldShowIntro() {
    const alreadySeen = sessionStorage.getItem('introShown') === 'true';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return !alreadySeen && !reducedMotion;
  }

  /**
   * Hides the intro and remembers that it has been seen.
   */
  onIntroFinished() {
    sessionStorage.setItem('introShown', 'true');
    this.showIntro.set(false);
  }
}
