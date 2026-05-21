import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
//import { Qheader } from '../buildingblocks/qheader/qheader';
import { Qfooter } from '../buildingblocks/qfooter/qfooter';
import { QuranDB } from '../services/quran-db.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Qfooter],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('DarsulQuranApp');
  constructor(private quranDB: QuranDB) {
    console.log('App constructor');

  }//
}
