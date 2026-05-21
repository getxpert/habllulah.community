import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qpopup } from './qpopup';

describe('Qpopup', () => {
  let component: Qpopup;
  let fixture: ComponentFixture<Qpopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qpopup]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qpopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
