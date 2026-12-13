import { commonTestProviders } from '../../testing/test-providers';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Tajweed } from './tajweed';

describe('Tajweed', () => {
  let component: Tajweed;
  let fixture: ComponentFixture<Tajweed>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Tajweed],
      providers: commonTestProviders,
    })
    .compileComponents();

    fixture = TestBed.createComponent(Tajweed);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
