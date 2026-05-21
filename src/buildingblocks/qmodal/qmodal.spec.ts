import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qmodal } from './qmodal';

describe('Qmodal', () => {
  let component: Qmodal;
  let fixture: ComponentFixture<Qmodal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qmodal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qmodal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
