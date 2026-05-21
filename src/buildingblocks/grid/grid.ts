import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular'; // Angular Data Grid Component
import type { ColDef } from 'ag-grid-community'; // Column Definition Type Interface
import { AllCommunityModule, ModuleRegistry, type GridReadyEvent } from "ag-grid-community";

ModuleRegistry.registerModules([AllCommunityModule]);
@Component({
  selector: 'app-grid',
  imports: [AgGridAngular],
  templateUrl: './grid.html',
  styleUrl: './grid.css',
})
export class Grid {
  @Input() rowData: any[] | undefined;
  @Input() columnDefs: ColDef[] | undefined;
  //@Input() defaultColDef: ColDef | undefined;

  @Output() gridReady = new EventEmitter<GridReadyEvent>();
  defaultColDef: ColDef = {
    flex: 1,
  };
  onGridReady(params: GridReadyEvent) {
    this.gridReady.emit(params);
  }
}
