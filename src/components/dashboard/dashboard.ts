import { Component, computed, inject } from '@angular/core';
import { QuranDB } from '../../services/quran-db.service';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts/core';
// Registers the chart types and components ECharts needs.
import '../../buildingblocks/echarts/echarts';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MatCardModule, MatIconModule, NgxEchartsDirective, CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  providers: [provideEchartsCore({ echarts })],

})
export class Dashboard {
  quranDB = inject(QuranDB);

  totalSurahs = computed(() => this.quranDB.QDB?.surah?.length || 0);
  totalAyahs = computed(() => this.quranDB.QDB?.ayah?.length || 0);
  totalWords = computed(() => this.quranDB.QDB?.words?.length || 0);

  meccanSurahs = computed(() => this.quranDB.QDB?.surah?.filter(s => s.revelation_place === 'Makkah').length || 0);
  medinanSurahs = computed(() => this.quranDB.QDB?.surah?.filter(s => s.revelation_place === 'Madinah').length || 0);

  chartOption = computed(() => ({
    tooltip: {
      trigger: 'item'
    },
    legend: {
      top: '5%',
      left: 'center'
    },
    series: [
      {
        name: 'Revelation Place',
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false,
          position: 'center'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 40,
            fontWeight: 'bold'
          }
        },
        labelLine: {
          show: false
        },
        data: [
          { value: this.meccanSurahs(), name: 'Makkah', itemStyle: { color: '#10b981' } }, // Emerald Green
          { value: this.medinanSurahs(), name: 'Madinah', itemStyle: { color: '#f59e0b' } } // Amber
        ]
      }
    ]
  }));
}
