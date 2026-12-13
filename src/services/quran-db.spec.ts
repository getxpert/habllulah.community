import { TestBed } from '@angular/core/testing';

import { QuranDB } from './quran-db.service';
import { commonTestProviders } from '../testing/test-providers';

describe('QuranDB', () => {
  let service: QuranDB;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: commonTestProviders });
    service = TestBed.inject(QuranDB);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
