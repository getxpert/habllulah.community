import { TestBed } from '@angular/core/testing';

import { AlaSQLDB } from './alasqldb';

describe('Alasqldb', () => {
  let service: AlaSQLDB;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AlaSQLDB);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
