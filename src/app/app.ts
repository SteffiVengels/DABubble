import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Session } from './session';

/**
 * Root component of the app. Starts the Session so login and logout are handled on every page.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private session = inject(Session);

  protected readonly title = signal('DABubble');
}
