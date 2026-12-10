import {Component, computed, input, output} from '@angular/core';
import {Button} from 'primeng/button';
import {DataTableComponent} from '@cerbeor/sandbox-ui/ui';
import {IisPatient} from '../../models/patient.model';
import {PATIENT_COLUMNS, patientRows} from '../../models/patient-row';
import {DateFormatPipe} from '../../../../shared/pipes/date-format.pipe';

/** A plain list of patients, for the pages that show some (an organization's, say); a click selects one. */
@Component({
  selector: 'app-patient-list',
  standalone: true,
  imports: [Button, DataTableComponent, DateFormatPipe],
  template: `
    <sui-data-table
      [rows]="rows()"
      [columns]="columns"
      [paginated]="paginator()"
      emptyMessage="No patients found."
      (rowSelect)="selected.emit($event.patient)"
    >
      <ng-template #cell let-row let-column="column">
        @if (column.field === 'birthDate') {
          {{ (row.birthDate | iisDate) || '—' }}
        } @else {
          {{ row[column.field] || '—' }}
        }
      </ng-template>
      <ng-template #actions let-row>
        <p-button icon="pi pi-eye" [rounded]="true" [text]="true" size="small" ariaLabel="View patient" (onClick)="selected.emit(row.patient)" />
      </ng-template>
    </sui-data-table>
  `,
})
export class PatientListComponent {
  patients = input.required<IisPatient[]>();
  paginator = input(true);

  selected = output<IisPatient>();

  readonly columns = PATIENT_COLUMNS;
  rows = computed(() => patientRows(this.patients()));
}
