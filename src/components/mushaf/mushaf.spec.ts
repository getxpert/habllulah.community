import { commonTestProviders } from '../../testing/test-providers';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Mushaf } from './mushaf';

describe('Mushaf', () => {
  let component: Mushaf;
  let fixture: ComponentFixture<Mushaf>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Mushaf],
      providers: commonTestProviders,
    })
    .compileComponents();

    fixture = TestBed.createComponent(Mushaf);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
