import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { FormsModule } from '@angular/forms';
import { ImportStrategy, SyncData } from '../../../../services/sync.service';

@Component({
  selector: 'app-import-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatRadioModule, FormsModule],
  template: `
    <h2 mat-dialog-title>Import Data</h2>
    <mat-dialog-content>
      <p>The selected file contains:</p>
      <ul>
        <li>{{ data.bookmarks.length }} Bookmarks</li>
        <li>{{ data.annotations.length }} Highlights</li>
      </ul>
      <p>How would you like to import this data?</p>
      
      <mat-radio-group [(ngModel)]="strategy" class="strategy-group">
        <mat-radio-button value="merge">
          <strong>Merge:</strong> Combine items. If items conflict, the most recently modified will be kept.
        </mat-radio-button>
        <mat-radio-button value="overwrite">
          <strong>Overwrite Existing:</strong> Imported items will overwrite your local ones if they conflict.
        </mat-radio-button>
        <mat-radio-button value="keep">
          <strong>Keep Existing:</strong> Your local items will be kept when there is a conflict.
        </mat-radio-button>
        <mat-radio-button value="fresh">
          <strong>Fresh Import:</strong> Erase all your current bookmarks/highlights and use only the imported file.
        </mat-radio-button>
      </mat-radio-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-raised-button color="primary" [mat-dialog-close]="strategy">Import</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .strategy-group {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin-top: 16px;
    }
    strong {
      color: var(--primary-color, #1976d2);
    }
  `]
})
export class ImportDialogComponent {
  strategy: ImportStrategy = 'merge';

  constructor(
    public dialogRef: MatDialogRef<ImportDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SyncData
  ) {}
}
