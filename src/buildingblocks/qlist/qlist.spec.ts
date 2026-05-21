import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qlist } from './qlist';

describe('Qlist', () => {
  let component: Qlist;
  let fixture: ComponentFixture<Qlist>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qlist]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qlist);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
