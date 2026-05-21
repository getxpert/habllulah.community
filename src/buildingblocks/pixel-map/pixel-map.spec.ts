import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PixelMap } from './pixel-map';

describe('PixelMap', () => {
  let component: PixelMap;
  let fixture: ComponentFixture<PixelMap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PixelMap]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PixelMap);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
