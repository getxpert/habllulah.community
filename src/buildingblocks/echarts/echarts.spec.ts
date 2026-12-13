import { commonTestProviders } from '../../testing/test-providers';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Echarts } from './echarts';

describe('Echarts', () => {
  let component: Echarts;
  let fixture: ComponentFixture<Echarts>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Echarts],
      providers: commonTestProviders,
    })
      .compileComponents();

    fixture = TestBed.createComponent(Echarts);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
