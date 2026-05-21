import {
  Component,
  Input,
  Output,
  EventEmitter,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnChanges,
  SimpleChanges
} from '@angular/core';
import { PixelItem } from '../../models/pixelitem';
import { NgIf } from '@angular/common';


@Component({
  selector: 'app-pixel-map',
  imports: [NgIf],
  templateUrl: './pixel-map.html',
  styleUrl: './pixel-map.css',
})
export class PixelMap implements OnChanges, AfterViewInit {
  @Input() items: PixelItem[] = [];
  @Input() pixelsPerItem = 1; // size of each cell in pixels
  @Input() aspectRatio = 1; // width / height ratio
  @Input() colours: string[] = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf']; // colour palette mapped by value index
  @Input() disabledColor = '#ecf0f1'; // default background color for disabled pixels


  @Output() itemClick = new EventEmitter<PixelItem>();
  @Output() itemDoubleClick = new EventEmitter<PixelItem>();


  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;


  canvasWidth = 0;
  canvasHeight = 0;

  // Tooltip state
  tooltipVisible = false;
  tooltipX = 0;
  tooltipY = 0;
  tooltipName = '';
  tooltipText = '';
  private ctx!: CanvasRenderingContext2D;
  private cols = 0;
  ngAfterViewInit(): void {
    this.ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.render();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (this.ctx) {
      this.render();
    }
  }


  private render(): void {
    console.log("Rendering pixel map");
    if (!this.items || this.items.length === 0) {
      return;
    }


    const total = this.items.length;


    this.cols = Math.ceil(Math.sqrt(total * this.aspectRatio));
    const rows = Math.ceil(total / this.cols);


    const width = this.cols * this.pixelsPerItem;
    const height = rows * this.pixelsPerItem;


    const canvas = this.canvasRef.nativeElement;


    // IMPORTANT: set width/height as properties, not attributes
    canvas.width = width;
    canvas.height = height;


    this.ctx.clearRect(0, 0, width, height);


    for (let i = 0; i < total; i++) {
      const item = this.items[i];


      const x = (this.cols - (i % this.cols) - 1) * this.pixelsPerItem;
      const y = Math.floor(i / this.cols) * this.pixelsPerItem;


      this.ctx.fillStyle = this.getColour(item.value);
      this.ctx.fillRect(x, y, this.pixelsPerItem, this.pixelsPerItem);
    }
  }

  private getColour(value: number | string): string {
    if (value === 'DISABLED') {
      return this.disabledColor;
    }

    if (!this.colours || this.colours.length === 0) {
      return '#000';
    }


    if (typeof value === 'number') {
      return this.colours[Math.abs(value) % this.colours.length];
    }


    return this.colours[Math.abs(this.hash(value as string)) % this.colours.length];
  }

  private hash(str: string): number {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h << 5) - h + str.charCodeAt(i);
      h |= 0;
    }
    return h;
  }
  private mapValueToColourIndex(value: number | string): number {
    if (typeof value === 'number') {
      return Math.abs(value) % this.colours.length;
    }
    return Math.abs(this.hashString(value)) % this.colours.length;
  }


  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }


  private getItemFromEvent(event: MouseEvent): PixelItem | null {
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / this.pixelsPerItem);
    const y = Math.floor((event.clientY - rect.top) / this.pixelsPerItem);


    const cols = this.canvasWidth / this.pixelsPerItem;
    const index = y * this.cols + (this.cols - x) - 1;
    //console.log("Index: " + index + " X: " + x + " Y: " + y + " Cols: " + cols);
    return this.items[index] ?? null;
  }


  onClick(event: MouseEvent): void {
    const item = this.getItemFromEvent(event);
    if (item) {
      this.itemClick.emit(item);
    }
  }


  onDblClick(event: MouseEvent): void {
    const item = this.getItemFromEvent(event);
    if (item) {
      this.itemDoubleClick.emit(item);
    }

  }
  onMouseMove(event: MouseEvent): void {
    const item = this.getItemFromEvent(event);

    if (!item) {
      this.hideTooltip();
      return;
    }

    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    this.tooltipX = event.clientX - rect.left;
    this.tooltipY = event.clientY - rect.top;
    this.tooltipName = item.name;
    this.tooltipText = item.tooltip;
    this.tooltipVisible = true;
  }

  hideTooltip(): void {
    this.tooltipVisible = false;
  }
}
