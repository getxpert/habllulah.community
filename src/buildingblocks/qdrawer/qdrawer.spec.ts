import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Qdrawer } from './qdrawer';

describe('Qdrawer', () => {
  let component: Qdrawer;
  let fixture: ComponentFixture<Qdrawer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Qdrawer]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Qdrawer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
