import { commonTestProviders } from '../../testing/test-providers';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qfooter } from './qfooter';

describe('Qfooter', () => {
  let component: Qfooter;
  let fixture: ComponentFixture<Qfooter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qfooter],
      providers: commonTestProviders,
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qfooter);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
