import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qheader } from './qheader';

describe('Qheader', () => {
  let component: Qheader;
  let fixture: ComponentFixture<Qheader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qheader]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qheader);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
