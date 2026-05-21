import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
// import echarts core
import * as echarts from 'echarts/core';
// import necessary echarts components
import { BarChart, PieChart, LineChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DataZoomComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { CommonModule } from '@angular/common';
import { EChartsCoreOption } from 'echarts/core';

echarts.use([
  BarChart,
  PieChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DataZoomComponent,
  CanvasRenderer,
]);

@Component({
  selector: 'app-echarts',
  standalone: true,
  imports: [CommonModule, NgxEchartsDirective],
  templateUrl: './echarts.html',
  styleUrl: './echarts.css',
  providers: [provideEchartsCore({ echarts })],
})
export class Echarts {
  @Input() chartOptions: EChartsCoreOption = {};
  @Input() chartStyle: { [key: string]: string } = {
    width: '100%',
    height: '100%',
  };

  @Output() chartClicked = new EventEmitter<any>();
  @Output() chartInitialized = new EventEmitter<any>();

  echartsInstance: any;

  onChartInit(ec: any) {
    this.echartsInstance = ec;
    this.chartInitialized.emit(ec);
  }

  onChartClick(event: any) {
    this.chartClicked.emit(event);
  }

  resizeChart() {
    if (this.echartsInstance) {
      this.echartsInstance.resize();
    }
  }
}
