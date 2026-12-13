import { Component, Inject, OnDestroy, output, signal } from '@angular/core';
import { AsyncPipe, DOCUMENT } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [AsyncPipe, RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss'
})
export class NavbarComponent implements OnDestroy {
  toggleMenu = output<void>();
  dark = signal(localStorage.getItem('theme') === 'dark');
  userMenuOpen = signal(false);

  constructor(
    public authService: AuthService,
    @Inject(DOCUMENT) private document: Document
  ) {
    this.applyTheme();
  }

  toggleTheme() {
    this.dark.set(!this.dark());
    this.applyTheme();
  }

  // kijelentkezéskor a belépő oldal világos, a mentett beállítás megmarad
  ngOnDestroy() {
    this.document.documentElement.setAttribute('data-bs-theme', 'light');
  }

  private applyTheme() {
    const theme = this.dark() ? 'dark' : 'light';
    this.document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('theme', theme);
  }
}