import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qnotification } from './qnotification';

describe('Qnotification', () => {
  let component: Qnotification;
  let fixture: ComponentFixture<Qnotification>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qnotification]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qnotification);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
