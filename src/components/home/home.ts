
import { QuranDB } from '../../services/quran-db.service';
import { AppState } from '../../services/app-state.service';

import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, signal, computed, inject, effect } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

import { colourPalettes } from '../../Libs/colourPalettes';
import { MatIconModule } from '@angular/material/icon';
import { Grammar } from '../grammar/grammar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';


import { Mushaf } from '../mushaf/mushaf';
import { Bookmarks } from '../sidebar/annotation/bookmarks/bookmarks';
import { Search } from '../sidebar/search/search';
import { Analytics } from "../analytics/analytics";
import { Tajweed } from '../tajweed/tajweed';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  imports: [Mushaf, Bookmarks, Search,
    MatButtonModule, MatCardModule,
    Analytics, MatIconModule, Grammar, MatProgressSpinnerModule, Tajweed, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

export class Home implements OnInit, OnDestroy {
  palettes: string[] = colourPalettes.colours;

  // ── Panel content selectors ────────────────────────────────
  authService = inject(AuthService);

  leftPanel  = signal<string>('mushaf');
  rightPanel = signal<string>('search');

  // ── Split / collapse state ─────────────────────────────────
  splitPercent        = signal(70);
  leftCollapsed       = signal(false);
  rightCollapsed      = signal(false);
  activePortraitPanel = signal<'left' | 'right'>('left');
  isPortrait          = signal(false);
  isSmallPortrait     = signal(false);

  leftPanelSize = computed(() => {
    if (this.isSmallPortrait()) return this.activePortraitPanel() === 'left' ? 100 : 0;
    if (this.leftCollapsed())   return 0;
    if (this.rightCollapsed())  return 100;
    return this.splitPercent();
  });

  rightPanelSize = computed(() => {
    if (this.isSmallPortrait()) return this.activePortraitPanel() === 'right' ? 100 : 0;
    if (this.rightCollapsed())  return 0;
    if (this.leftCollapsed())   return 100;
    return 100 - this.splitPercent();
  });

  leftCollapseIcon = computed(() =>
    this.isPortrait()
      ? (this.leftCollapsed()  ? 'expand_more'  : 'expand_less')
      : (this.leftCollapsed()  ? 'chevron_right' : 'chevron_left'));

  rightCollapseIcon = computed(() =>
    this.isPortrait()
      ? (this.rightCollapsed() ? 'expand_less'  : 'expand_more')
      : (this.rightCollapsed() ? 'chevron_left' : 'chevron_right'));

  firstIcon = computed(() => {
    if (this.isPortrait()) {
      // Portrait: Left button collapses Top (Left panel)
      return this.leftCollapsed() ? 'chevron_right' : 'chevron_left';
    } else {
      // Landscape: Top button collapses Right
      return this.rightCollapsed() ? 'chevron_left' : 'chevron_right';
    }
  });

  secondIcon = computed(() => {
    if (this.isPortrait()) {
      // Portrait: Right button collapses Bottom (Right panel)
      return this.rightCollapsed() ? 'chevron_left' : 'chevron_right';
    } else {
      // Landscape: Bottom button collapses Left
      return this.leftCollapsed() ? 'chevron_right' : 'chevron_left';
    }
  });

  logoVisibleInLeft = computed(() => {
    if (this.isPortrait()) {
      return !this.leftCollapsed(); // Vertical: show in top (left) if visible
    } else {
      return this.rightCollapsed(); // Horizontal: show in left if right is collapsed
    }
  });

  logoVisibleInRight = computed(() => {
    if (this.isPortrait()) {
      return this.leftCollapsed(); // Vertical: show in bottom (right) if top is collapsed
    } else {
      return !this.rightCollapsed(); // Horizontal: show in right if not collapsed
    }
  });

  // ── Resizer drag ───────────────────────────────────────────
  private _dragging = false;

  private _mqPortrait: MediaQueryList | null = null;
  private _mqSmall:    MediaQueryList | null = null;
  private _mqPortraitCb = (e: MediaQueryListEvent) => this.isPortrait.set(e.matches);
  private _mqSmallCb    = (e: MediaQueryListEvent) => this.isSmallPortrait.set(e.matches);

  private _onMouseMove = (e: MouseEvent) => { if (this._dragging) this._updateSplit(e.clientX, e.clientY); };
  private _onMouseUp   = () => { this._dragging = false; document.removeEventListener('mousemove', this._onMouseMove); document.removeEventListener('mouseup', this._onMouseUp); };
  private _onTouchMove = (e: TouchEvent) => { if (this._dragging) { e.preventDefault(); this._updateSplit(e.touches[0].clientX, e.touches[0].clientY); } };
  private _onTouchEnd  = () => { this._dragging = false; document.removeEventListener('touchmove', this._onTouchMove); document.removeEventListener('touchend', this._onTouchEnd); };

  private _updateSplit(cx: number, cy: number) {
    if (this.leftCollapsed()) this.leftCollapsed.set(false);
    if (this.rightCollapsed()) this.rightCollapsed.set(false);

    const ws = document.querySelector('.home-workspace') as HTMLElement;
    if (!ws) return;
    const r = ws.getBoundingClientRect();
    const pct = this.isPortrait()
      ? ((cy - r.top)  / r.height) * 100
      : ((cx - r.left) / r.width)  * 100;
    this.splitPercent.set(Math.max(15, Math.min(85, pct)));
  }

  onResizerMouseDown(e: MouseEvent) {
    e.preventDefault();
    this._dragging = true;
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('mouseup',   this._onMouseUp);
  }

  onResizerTouchStart(e: TouchEvent) {
    e.preventDefault();
    this._dragging = true;
    document.addEventListener('touchmove', this._onTouchMove, { passive: false });
    document.addEventListener('touchend',  this._onTouchEnd);
  }

  toggleLeft() {
    if (this.leftCollapsed()) { this.leftCollapsed.set(false); }
    else { this.leftCollapsed.set(true); this.rightCollapsed.set(false); }
  }

  toggleRight() {
    if (this.rightCollapsed()) { this.rightCollapsed.set(false); }
    else { this.rightCollapsed.set(true); this.leftCollapsed.set(false); }
  }

  collapseFirst() {
    if (this.isPortrait()) this.toggleLeft();
    else this.toggleRight();
  }

  collapseSecond() {
    if (this.isPortrait()) this.toggleRight();
    else this.toggleLeft();
  }


  constructor(public quranDB: QuranDB) {

    // Sync right panel selection to AppState so Mushaf knows when search is active
    const appState = inject(AppState);
    effect(() => {
      appState.activeRightPanel.set(this.rightPanel());
    });

  }
  async ngOnInit() {

    // Set up orientation / small-screen media queries
    this._mqPortrait = window.matchMedia('(orientation: portrait)');
    this._mqSmall    = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
    this.isPortrait.set(this._mqPortrait.matches);
    this.isSmallPortrait.set(this._mqSmall.matches);
    this._mqPortrait.addEventListener('change', this._mqPortraitCb);
    this._mqSmall.addEventListener('change', this._mqSmallCb);
  }

  ngOnDestroy() {
    this._mqPortrait?.removeEventListener('change', this._mqPortraitCb);
    this._mqSmall?.removeEventListener('change', this._mqSmallCb);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mouseup',   this._onMouseUp);
    document.removeEventListener('touchmove', this._onTouchMove);
    document.removeEventListener('touchend',  this._onTouchEnd);
  }
}
