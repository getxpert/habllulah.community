import { Component, OnInit, OnDestroy, ViewChildren, QueryList, ElementRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Echarts } from '../../buildingblocks/echarts/echarts';
import { Grid } from '../../buildingblocks/grid/grid';
import { QuranDB } from '../../services/quran-db.service';
import { colourPalettes } from '../../Libs/colourPalettes';
import { arrPos } from '../../Libs/pos';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { EChartsCoreOption } from 'echarts/core';
import type { ColDef } from 'ag-grid-community';

// ── New engine types
import { EngineEvent, FilterDefinition } from '../../Libs/search-crossfilter';

interface ActiveFilter {
  table: string;
  column: string;
  value: any;
  label: string;
}

@Component({
  selector: 'app-analytics',
  imports: [CommonModule, Echarts, Grid, MatButtonModule, MatIconModule, MatChipsModule],
  templateUrl: './analytics.html',
  styleUrl: './analytics.css',
})
export class Analytics implements OnInit, OnDestroy {
  @ViewChildren(Echarts) chartComponents!: QueryList<Echarts>;

  // Active filters tracking
  activeFilters: ActiveFilter[] = [];

  // KPI values
  totalWords = 0;
  totalAyahs = 0;
  totalSurahs = 0;
  totalJuz = 0;
  uniqueLemmas = 0;
  uniqueRoots = 0;

  // Chart options
  posChartOptions: EChartsCoreOption = {};
  ayahPerSurahChartOptions: EChartsCoreOption = {};
  revelationChartOptions: EChartsCoreOption = {};
  surahPerJuzChartOptions: EChartsCoreOption = {};
  rootChartOptions: EChartsCoreOption = {};
  lemmaChartOptions: EChartsCoreOption = {};
  marksChartOptions: EChartsCoreOption = {};
  muqattaatChartOptions: EChartsCoreOption = {};

  // Ayah grid
  ayahColDefs: ColDef[] = [
    { 
      field: 'surah', 
      headerName: 'Surah', 
      maxWidth: 120,
      width: 100, 
      sortable: true, 
      filter: false,
      valueFormatter: (params) => {
        const surahIndex = params.data?.surah?.toString() || params.value?.toString();
        const surahs = this.quranDB.QDB?.surah || [];
        const s = surahs.find((s: any) => s.index === surahIndex);
        const surahName = s ? s.name : (surahIndex || '');
        const ayahNum = params.data?.surah_index || '';
        return ayahNum ? `${ayahNum}_${surahName}` : surahName;
      }
    },
    {
      field: 'text', headerName: 'Ayah', flex: 1, sortable: false, filter: true,
      cellStyle: { 'font-family': "'Calibri', sans-serif", 'font-size': '18px', 'direction': 'rtl', 'text-align': 'right' }
    },
  ];
  ayahRowData: any[] = [];

  private chartInstances: Map<string, any> = new Map();
  private resizeObserver?: ResizeObserver;

  private palette = colourPalettes.colours;
  private readonly textColor = '#333';
  private readonly axisLineColor = '#ccc';
  private readonly splitLineColor = '#eee';
  private readonly bgColor = 'transparent';

  /** Bound reference kept so we can remove the exact same listener in ngOnDestroy. */
  private readonly onAnalyticsReady = (_e: EngineEvent) => this.buildAllCharts();

  constructor(public quranDB: QuranDB, private el: ElementRef, private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    // Subscribe to the engine's analyticsReady event so charts rebuild
    // automatically after any filter/propagation cycle.
    this.quranDB.arss.onEvent('analyticsReady', this.onAnalyticsReady);

    setTimeout(() => this.buildAllCharts(), 200);

    this.resizeObserver = new ResizeObserver(() => this.resizeAllCharts());
    this.resizeObserver.observe(this.el.nativeElement);
  }

  ngOnDestroy() {
    this.quranDB.arss.offEvent('analyticsReady', this.onAnalyticsReady);
    this.resizeObserver?.disconnect();
  }

  onChartInit(chartKey: string, instance: any) {
    this.chartInstances.set(chartKey, instance);
    setTimeout(() => instance?.resize(), 10);
  }

  buildAllCharts() {
    if (!this.quranDB.QDB) return;
    this.updateKPIs();
    this.buildPosChart();
    this.buildAyahPerSurahChart();
    this.buildRevelationChart();
    this.buildSurahPerJuzChart();
    this.buildRootChart();
    this.buildLemmaChart();
    this.buildMarksChart();
    this.buildMuqattaatChart();
    this.updateAyahGrid();
    // Force Angular change detection — the analyticsReady event fires from a
    // setTimeout (debounce) outside NgZone, so the view would otherwise stay
    // stale until an unrelated interaction triggered a render cycle.
    this.cdr.detectChanges();
    setTimeout(() => this.resizeAllCharts(), 50);
  }

  // ── KPIs ────────────────────────────────────────────────────────────────────

  private updateKPIs() {
    const arss = this.quranDB.arss;
    const words = arss.getFilteredData('words');
    this.totalWords = words.length;
    this.totalAyahs = arss.getFilteredData('ayah').length;
    this.totalSurahs = arss.getFilteredData('surah').length;
    this.totalJuz = arss.getFilteredData('juz').length;

    const lemmaSet = new Set<string>();
    const rootSet = new Set<string>();
    for (const w of words as any[]) {
      if (w.lemma?.trim()) lemmaSet.add(w.lemma);
      if (w.root_letters?.trim()) rootSet.add(w.root_letters);
    }
    this.uniqueLemmas = lemmaSet.size;
    this.uniqueRoots = rootSet.size;
  }

  // ── Multi-select helpers ─────────────────────────────────────────────────────

  private getSelectedValues(table: string, column: string): Set<string> {
    const selected = new Set<string>();
    for (const f of this.activeFilters) {
      if (f.table === table && f.column === column) selected.add(String(f.value));
    }
    return selected;
  }

  private applySelectionColors(
    data: { name: string; value: number }[],
    table: string, column: string,
    colorFn: (i: number, name: string) => string
  ): any[] {
    const selected = this.getSelectedValues(table, column);
    const hasSelection = selected.size > 0;
    return data.map((d, i) => ({
      value: d.value, name: d.name,
      itemStyle: {
        color: hasSelection && !selected.has(d.name) ? '#d0d0d0' : colorFn(i, d.name),
        opacity: hasSelection && !selected.has(d.name) ? 0.4 : 1,
      },
    }));
  }

  private applyBarSelectionColors(
    data: { name: string; value: number }[],
    table: string, column: string,
    gradientColors: [string, string],
    horizontal = false
  ): any[] {
    const selected = this.getSelectedValues(table, column);
    const hasSelection = selected.size > 0;
    return data.map(d => ({
      value: d.value,
      itemStyle: hasSelection && !selected.has(d.name)
        ? { color: '#d0d0d0', opacity: 0.35, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] }
        : {
          color: {
            type: 'linear', x: 0, y: 0,
            x2: horizontal ? 1 : 0, y2: horizontal ? 0 : 1,
            colorStops: [
              { offset: 0, color: gradientColors[0] },
              { offset: 1, color: gradientColors[1] },
            ],
          },
          borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0],
        },
    }));
  }

  // ── Chart 1: POS Pie ─────────────────────────────────────────────────────────

  private tagToTypeMap?: Map<string, string>;

  private getPosType(pos: string): string {
    if (!pos) return 'Unknown';

    if (!this.tagToTypeMap) {
      this.tagToTypeMap = new Map<string, string>();
      const morphPos = this.quranDB.QDB?.morphology_pos || [];
      for (const row of morphPos) {
        if (row.Tag && row.Type) {
          this.tagToTypeMap.set(row.Tag.trim(), row.Type.trim());
        }
      }
    }

    const parts = pos.split(/\s+/).map(p => p.trim()).filter(Boolean);
    const types = parts.map(part => this.tagToTypeMap!.get(part) || part);
    const uniqueTypes = Array.from(new Set(types));
    return uniqueTypes.join(' + ');
  }

  private buildPosChart() {
    const rawData = this.quranDB.arss.countBy('words', 'POS', true);

    // Group and aggregate count by Type from morphology_pos.csv
    const typeCountMap = new Map<string, number>();
    for (const d of rawData) {
      const typeName = this.getPosType(d['POS'] || 'Unknown');
      typeCountMap.set(typeName, (typeCountMap.get(typeName) || 0) + d['count']);
    }

    const data = Array.from(typeCountMap.entries()).map(([name, count]) => ({
      name,
      value: count
    }));
    data.sort((a, b) => b.value - a.value);

    const chartData = this.applySelectionColors(
      data,
      'words', 'POS', (i) => this.palette[i % this.palette.length]
    );

    this.posChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: {
        trigger: 'item',
        formatter: (p: any) => `<div style="font-size:16px;font-weight:500">${p.name}: ${p.value} (${p.percent}%)</div>`,
        backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333' },
      },
      legend: {
        orient: 'vertical', left: 'left', top: 'middle', type: 'scroll',
        textStyle: { color: this.textColor, fontSize: 10 },
        formatter: (name: string) => name,
      },
      series: [{
        name: 'Part of Speech', type: 'pie',
        radius: ['35%', '70%'], center: ['55%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold', color: '#333' }, itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.15)' } },
        data: chartData,
      }],
    };
  }

  // ── Chart 2: Ayahs per Surah ─────────────────────────────────────────────────

  private buildAyahPerSurahChart() {
    const data = this.quranDB.arss.countBy('ayah', 'surah', true);
    data.sort((a: any, b: any) => Number(a.surah) - Number(b.surah));
    const items = data.map((d: any) => ({ name: String(d.surah), value: d.count }));
    const barData = this.applyBarSelectionColors(items, 'ayah', 'surah', [this.palette[3], this.palette[5]]);
    const surahTable = this.quranDB.arss.getFullData('surah');
    const surahLookup = new Map((surahTable as any[]).map(s => [s.index, s]));
    this.ayahPerSurahChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: {
        trigger: 'axis', backgroundColor: '#fff', borderColor: '#ddd',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const s = surahLookup.get(params[0].name);
          return `<div style="font-size:16px"><b>${s ? `Surah ${s.index}: ${s.latin} (${s.name})` : `Surah ${params[0].name}`}</b><br/>Total Ayahs: ${params[0].value}</div>`;
        }
      },
      grid: { left: 50, right: 20, top: 20, bottom: 60 },
      xAxis: { type: 'category', data: items.map(d => d.name), axisLabel: { color: this.textColor, fontSize: 10, rotate: 45 }, axisLine: { lineStyle: { color: this.axisLineColor } }, name: 'Surah #', nameTextStyle: { color: this.textColor } },
      yAxis: { type: 'value', axisLabel: { color: this.textColor }, axisLine: { lineStyle: { color: this.axisLineColor } }, splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } } },
      dataZoom: [{ type: 'inside', start: 0, end: 100 }, { type: 'slider', start: 0, end: 100, height: 18, bottom: 5, borderColor: '#ccc', textStyle: { color: this.textColor } }],
      series: [{ type: 'bar', data: barData, barMaxWidth: 20 }],
    };
  }

  // ── Chart 3: Revelation Place Pie ────────────────────────────────────────────

  private buildRevelationChart() {
    const data = this.quranDB.arss.countBy('surah', 'revelation_place', true);
    const colorMap: any = { 'مكية': '#000000ff', 'مدنية': '#2ECC71', Makkah: '#000000ff', Madinah: '#2ECC71', Meccan: '#000000ff', Medinan: '#2ECC71' };
    const chartData = this.applySelectionColors(
      data.map((d: any) => ({ name: d.revelation_place || 'Unknown', value: d.count })),
      'surah', 'revelation_place', (_i, name) => colorMap[name] || this.palette[6]
    );
    this.revelationChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'item', formatter: '{b}: {c} surahs ({d}%)', backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333' } },
      legend: { orient: 'vertical', left: 'left', top: 'middle', textStyle: { color: this.textColor, fontSize: 11 } },
      series: [{ name: 'Revelation Place', type: 'pie', radius: ['40%', '72%'], center: ['55%', '50%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 3 }, label: { show: false }, emphasis: { itemStyle: { shadowBlur: 15, shadowColor: 'rgba(0,0,0,0.15)' } }, data: chartData }],
    };
  }

  // ── Chart 4: Surahs per Juz ──────────────────────────────────────────────────

  private buildSurahPerJuzChart() {
    const ayahs = this.quranDB.arss.getFilteredData('ayah', 'juz') as any[];
    const juzSurahs = new Map<string, Set<string>>();
    for (const a of ayahs) {
      if (!juzSurahs.has(a.juz)) juzSurahs.set(a.juz, new Set());
      juzSurahs.get(a.juz)!.add(a.surah);
    }
    const data = Array.from(juzSurahs.entries()).map(([juz, surahs]) => ({ name: juz, value: surahs.size })).sort((a, b) => Number(a.name) - Number(b.name));
    const barData = this.applyBarSelectionColors(data, 'ayah', 'juz', [this.palette[1], this.palette[13]]);
    const juzTable = this.quranDB.arss.getFullData('juz');
    const juzLookup = new Map((juzTable as any[]).map(j => [j.index, j]));
    this.surahPerJuzChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'axis', backgroundColor: '#fff', borderColor: '#ddd', axisPointer: { type: 'shadow' }, formatter: (params: any) => { const j = juzLookup.get(params[0].name); return `<div style="font-size:16px"><b>${j ? `Juz ${j.index} - ${j.name} (${j.phonetic})` : `Juz ${params[0].name}`}</b><br/>Total Surahs: ${params[0].value}</div>`; } },
      grid: { left: 40, right: 20, top: 20, bottom: 40 },
      xAxis: { type: 'category', data: data.map(d => d.name), axisLabel: { color: this.textColor, fontSize: 10, interval: 2 }, axisLine: { lineStyle: { color: this.axisLineColor } }, name: 'Juz #', nameTextStyle: { color: this.textColor } },
      yAxis: { type: 'value', axisLabel: { color: this.textColor }, axisLine: { lineStyle: { color: this.axisLineColor } }, splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } } },
      series: [{ type: 'bar', data: barData, barMaxWidth: 18 }],
    };
  }

  // ── Chart 5: Top Root Letters ────────────────────────────────────────────────

  private buildRootChart() {
    const data = this.quranDB.arss.countBy('words', 'root_letters', true);
    data.sort((a: any, b: any) => b.count - a.count);
    const top = (data as any[]).filter(d => d.root_letters?.trim()).slice(0, 5).reverse();
    const items = top.map((d: any) => ({ name: d.root_letters, value: d.count }));
    const barData = this.applyBarSelectionColors(items, 'words', 'root_letters', [this.palette[4], this.palette[11]], true);
    this.rootChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'axis', backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333', fontSize: 16 }, axisPointer: { type: 'shadow' } },
      grid: { left: 80, right: 30, top: 10, bottom: 20 },
      xAxis: { type: 'value', axisLabel: { color: this.textColor }, axisLine: { lineStyle: { color: this.axisLineColor } }, splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } } },
      yAxis: { type: 'category', data: items.map(d => d.name), axisLabel: { color: this.textColor, fontSize: 24, fontFamily: "'Traditional Arabic', 'Scheherazade New', 'Amiri', serif" }, axisLine: { lineStyle: { color: this.axisLineColor } } },
      series: [{ type: 'bar', data: barData, barMaxWidth: 24 }],
    };
  }

  // ── Chart 6: Top Lemmas ──────────────────────────────────────────────────────

  private buildLemmaChart() {
    const data = this.quranDB.arss.countBy('words', 'lemma', true);
    data.sort((a: any, b: any) => b.count - a.count);
    const top = (data as any[]).filter(d => d.lemma?.trim()).slice(0, 5).reverse();
    const items = top.map((d: any) => ({ name: d.lemma, value: d.count }));
    const barData = this.applyBarSelectionColors(items, 'words', 'lemma', [this.palette[2], this.palette[9]], true);
    this.lemmaChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'axis', backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333', fontSize: 16 }, axisPointer: { type: 'shadow' } },
      grid: { left: 80, right: 30, top: 10, bottom: 20 },
      xAxis: { type: 'value', axisLabel: { color: this.textColor }, axisLine: { lineStyle: { color: this.axisLineColor } }, splitLine: { lineStyle: { color: this.splitLineColor, type: 'dashed' } } },
      yAxis: { type: 'category', data: items.map(d => d.name), axisLabel: { color: this.textColor, fontSize: 24, fontFamily: "'Traditional Arabic', 'Scheherazade New', 'Amiri', serif" }, axisLine: { lineStyle: { color: this.axisLineColor } } },
      series: [{ type: 'bar', data: barData, barMaxWidth: 24 }],
    };
  }

  // ── Chart 7: Ayah Marks Pie ──────────────────────────────────────────────────

  private buildMarksChart() {
    const ayahs = this.quranDB.arss.getFilteredData('ayah', 'mark') as any[];
    const sajdaCount = ayahs.filter(a => a.mark === 'S').length;
    const rukuCount = ayahs.filter(a => a.mark === 'R').length;
    const items = [{ name: 'Sajda', value: sajdaCount }, { name: 'Ruku', value: rukuCount }];
    const colorMap: any = { Sajda: '#E74C3C', Ruku: '#3498DB', Normal: '#95A5A6' };
    const chartData = this.applySelectionColors(items, 'ayah', 'mark', (_i, name) => colorMap[name]);
    this.marksChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'item', formatter: '<div style="font-size:16px;font-weight:500">{b}: {c} ayahs ({d}%)</div>', backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333' } },
      legend: { orient: 'vertical', left: 'left', top: 'middle', textStyle: { color: this.textColor, fontSize: 11 } },
      series: [{ name: 'Ayah Marks', type: 'pie', radius: ['40%', '72%'], center: ['55%', '50%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 3 }, label: { show: false }, emphasis: { itemStyle: { shadowBlur: 15, shadowColor: 'rgba(0,0,0,0.15)' } }, data: chartData }],
    };
  }

  // ── Chart 8: Muqatta'at Pie ──────────────────────────────────────────────────

  private buildMuqattaatChart() {
    const muqattaat = this.quranDB.arss.getFilteredData('muqattaat', 'muqattaat') as any[];
    const letterCounts = new Map<string, number>();
    for (const m of muqattaat) {
      const letters = m.muqattaat || '';
      if (letters.trim()) letterCounts.set(letters, (letterCounts.get(letters) || 0) + 1);
    }
    const barItems = Array.from(letterCounts.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const chartData = this.applySelectionColors(barItems, 'muqattaat', 'muqattaat', (i) => this.palette[i % this.palette.length]);
    this.muqattaatChartOptions = {
      backgroundColor: this.bgColor,
      tooltip: { trigger: 'item', formatter: '{b}: {c} surahs ({d}%)', backgroundColor: '#fff', borderColor: '#ddd', textStyle: { color: '#333' } },
      legend: { type: 'scroll', orient: 'vertical', left: 'left', top: 'middle', textStyle: { color: this.textColor, fontSize: 10 } },
      series: [{ name: 'muqattaat', type: 'pie', radius: ['40%', '72%'], center: ['65%', '50%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 3 }, label: { show: false }, emphasis: { itemStyle: { shadowBlur: 15, shadowColor: 'rgba(0,0,0,0.15)' } }, data: chartData }],
    };
  }

  // ── Ayah grid ────────────────────────────────────────────────────────────────

  private updateAyahGrid() {
    this.ayahRowData = this.quranDB.arss.getFilteredData('ayah');
  }

  // ── Crossfilter interactions ──────────────────────────────────────────────────

  onPosClick(event: any) { this.toggleFilter('words', 'POS', event.name, `POS: ${event.name}`); }
  onAyahPerSurahClick(event: any) { this.toggleFilter('ayah', 'surah', event.name, `Surah: ${event.name}`); }
  onRevelationClick(event: any) { this.toggleFilter('surah', 'revelation_place', event.name, `Revelation: ${event.name}`); }
  onSurahPerJuzClick(event: any) { this.toggleFilter('ayah', 'juz', event.name, `Juz: ${event.name}`); }
  onRootClick(event: any) { this.toggleFilter('words', 'root_letters', event.name, `Root: ${event.name}`); }
  onLemmaClick(event: any) { this.toggleFilter('words', 'lemma', event.name, `Lemma: ${event.name}`); }
  onMarkClick(event: any) {
    // Store the display name as the filter value — mapped back to raw in applyAllFilters
    this.toggleFilter('ayah', 'mark', event.name, `Mark: ${event.name}`);
  }
  onMuqattaatClick(event: any) { this.toggleFilter('muqattaat', 'muqattaat', event.name, `muqattaat: ${event.name}`); }

  private toggleFilter(table: string, column: string, value: any, label: string) {
    const idx = this.activeFilters.findIndex(f => f.table === table && f.column === column && f.value === value);
    if (idx >= 0) this.activeFilters.splice(idx, 1);
    else this.activeFilters.push({ table, column, value, label });
    this.applyAllFilters();
  }

  removeFilter(filter: ActiveFilter) {
    const idx = this.activeFilters.indexOf(filter);
    if (idx >= 0) this.activeFilters.splice(idx, 1);
    this.applyAllFilters();
  }

  clearAllFilters() {
    this.activeFilters = [];
    this.applyAllFilters();
  }

  private applyAllFilters() {
    const arss = this.quranDB.arss;

    // Use a transaction so all mutations produce a single propagation + one analyticsReady event
    arss.engine.beginTransaction();
    arss.engine.clearFilters();   // wipes all tables inside the transaction

    // Group active filters by table → column → values[]
    const byTable = new Map<string, Map<string, any[]>>();
    for (const f of this.activeFilters) {
      if (!byTable.has(f.table)) byTable.set(f.table, new Map());
      const byCol = byTable.get(f.table)!;
      if (!byCol.has(f.column)) byCol.set(f.column, []);
      byCol.get(f.column)!.push(f.value);
    }

    byTable.forEach((byCol, table) => {
      byCol.forEach((values, column) => {
        let filterValues = values;
        if (table === 'words' && column === 'POS') {
          // values contains the selected Types (e.g. ['Nouns', 'Verbs'])
          // Map them back to the list of raw POS tags in the database
          const tags: string[] = [];
          const words = this.quranDB.arss.getFullData('words') as any[];
          const uniquePos = Array.from(new Set(words.map(w => w.POS || '')));
          for (const pos of uniquePos) {
            const type = this.getPosType(pos);
            if (values.includes(type)) {
              tags.push(pos);
            }
          }
          filterValues = tags;
        } else if (table === 'ayah' && column === 'mark') {
          // values contains display names (e.g. ['Sajda', 'Ruku'])
          // Map them back to the raw mark values in the database
          const markMap: Record<string, string> = { 'Sajda': 'S', 'Ruku': 'R', 'Normal': '.' };
          filterValues = values.map(v => markMap[v] || v);
        }

        const filterDef: FilterDefinition = filterValues.length === 1
          ? { column, operator: 'eq', value: filterValues[0] }
          : { column, operator: 'in', value: filterValues };
        arss.engine.addFilter(table, filterDef);
      });
    });

    arss.engine.commitTransaction();
    // buildAllCharts() fires automatically via the 'analyticsReady' event listener
  }

  private resizeAllCharts() {
    this.chartInstances.forEach(instance => instance?.resize());
  }
}
