import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Grid } from '../../../../buildingblocks/grid/grid';
import {
  AnnotationService, Annotation,
  HIGHLIGHT_COLORS, UNDERLINE_COLORS, COLOR_LABELS
} from '../../../../services/annotation.service';
import type { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-comments',
  standalone: true,
  imports: [
    CommonModule, FormsModule, Grid,
    MatIconModule, MatButtonModule, MatCardModule,
    MatInputModule, MatFormFieldModule, MatSelectModule
  ],
  templateUrl: './comments.html',
  styleUrl: './comments.css',
})
export class Comments {
  annotationService = inject(AnnotationService);

  // Grid data
  annotations = computed(() => {
    return this.annotationService.annotations().map(a => ({
      ...a,
      typeIcon: a.type === 'highlight' ? '🖍️' : a.type === 'underline' ? '─' : '💬',
      colorLabel: COLOR_LABELS[a.colorIndex] || '',
      surahDisplay: a.surahName || `Surah ${a.surahIndex + 1}`,
      ayahDisplay: a.ayahIndex + 1,
      wordDisplay: a.wordText || '',//`Word ${a.wordIndex + 1} (${a.wordText || ''})`,
      dateDisplay: new Date(a.timestamp).toLocaleDateString(),
    }));
  });

  columnDefs: ColDef[] = [
    { field: 'typeIcon', headerName: 'Type', flex: 8, sortable: true, filter: false },
    { field: 'surahDisplay', headerName: 'Surah', flex: 15, sortable: true, filter: false },
    { field: 'ayahDisplay', headerName: 'Ayah', flex: 9, sortable: true, filter: false },
    { field: 'wordDisplay', headerName: 'Word', flex: 15, sortable: true, filter: false },
    { field: 'colorLabel', headerName: 'Colour', flex: 10, sortable: true, filter: false },
    /* { field: 'heading', headerName: 'Heading', flex: 20, sortable: true, filter: false },
     { field: 'text', headerName: 'Comment', flex: 25, sortable: false, filter: false },*/
    { field: 'dateDisplay', headerName: 'Date', flex: 14, sortable: true, filter: false },
  ];

  // Editing state
  editingAnnotation = signal<Annotation | null>(null);
  editHeading = signal('');
  editText = signal('');
  editColorIndex = signal(0);

  underlineColors = UNDERLINE_COLORS;
  colorLabels = COLOR_LABELS;

  startEdit(annotation: Annotation) {
    this.editingAnnotation.set(annotation);
    this.editHeading.set(annotation.heading || '');
    this.editText.set(annotation.text || '');
    this.editColorIndex.set(annotation.colorIndex);
  }

  cancelEdit() {
    this.editingAnnotation.set(null);
  }

  saveEdit() {
    const annotation = this.editingAnnotation();
    if (annotation) {
      this.annotationService.updateAnnotation(annotation.id, {
        heading: this.editHeading(),
        text: this.editText(),
        colorIndex: this.editColorIndex(),
      });
      this.editingAnnotation.set(null);
    }
  }

  deleteAnnotation(annotation: Annotation) {
    this.annotationService.removeAnnotation(annotation.id);
  }

  // Called when grid row is clicked
  onRowClicked(event: any) {
    const data = event?.data || event;
    if (data?.id) {
      const annotation = this.annotationService.annotations().find(a => a.id === data.id);
      if (annotation) {
        this.startEdit(annotation);
      }
    }
  }
}
