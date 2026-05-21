import { TestBed } from '@angular/core/testing';

import { QuranDB } from './quran-db';

describe('QuranDB', () => {
  let service: QuranDB;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(QuranDB);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
