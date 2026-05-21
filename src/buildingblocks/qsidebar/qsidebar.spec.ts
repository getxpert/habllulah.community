import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qsidebar } from './qsidebar';

describe('Qsidebar', () => {
  let component: Qsidebar;
  let fixture: ComponentFixture<Qsidebar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qsidebar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qsidebar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
