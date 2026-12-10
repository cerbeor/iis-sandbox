import {Component, computed, inject, OnInit, signal, viewChild} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {Button} from 'primeng/button';
import {
  DataTableComponent,
  JsonViewerDialogComponent,
  RecordTool,
  RecordToolsComponent,
} from '@cerbeor/sandbox-ui/ui';
import {PatientMaster} from '../../models/patient.model';
import {PATIENT_COLUMNS, PATIENT_SEARCH_FIELDS, PatientRow, patientRows} from '../../models/patient-row';
import {PatientApiService} from '../../services/patient-api.service';
import {DateFormatPipe} from '../../../../shared/pipes/date-format.pipe';
import {PatientHistoryDialogComponent} from '../patient-history-dialog/patient-history-dialog.component';

type PatientTool = 'view' | 'history' | 'json' | 'fhir';

@Component({
  selector: 'app-patient-search',
  standalone: true,
  imports: [
    Button,
    DataTableComponent,
    RecordToolsComponent,
    JsonViewerDialogComponent,
    DateFormatPipe,
    PatientHistoryDialogComponent,
  ],
  template: `
    <div class="patient-search">
      <h1>Patients</h1>

      <sui-data-table
        [rows]="rows()"
        [columns]="columns"
        [loading]="loading()"
        [searchFields]="searchFields"
        searchPlaceholder="Search patients..."
        emptyMessage="No patients found."
        loadingMessage="Loading patients…"
      >
        <ng-template #cell let-row let-column="column">
          @if (column.field === 'birthDate') {
            {{ (row.birthDate | iisDate) || '—' }}
          } @else {
            {{ row[column.field] || '—' }}
          }
        </ng-template>
        <ng-template #actions let-row>
          <p-button icon="pi pi-eye" [rounded]="true" [text]="true" size="small" ariaLabel="View patient" (onClick)="onSelectPatient(row)" />
        </ng-template>
        <ng-template #expansion let-row>
          <sui-record-tools [tools]="tools" (toolSelect)="onTool($event, row)" />
        </ng-template>
      </sui-data-table>
    </div>
    <app-patient-history-dialog #historyDialog />
    <sui-json-viewer-dialog header="FHIR Patient" />
  `,
  styles: `
    h1 { margin: 0 0 1rem; }
  `,
})
export class PatientSearchComponent implements OnInit {
  private patientApi = inject(PatientApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly historyDialog = viewChild.required(PatientHistoryDialogComponent);
  readonly jsonViewer = viewChild.required(JsonViewerDialogComponent);

  readonly columns = PATIENT_COLUMNS;
  readonly searchFields = PATIENT_SEARCH_FIELDS;
  readonly tools: RecordTool<PatientTool>[] = [
    {action: 'view', label: 'View', icon: 'pi pi-eye', tooltip: 'Open the patient record'},
    {action: 'history', label: 'History', icon: 'pi pi-clock', tooltip: 'Messages and FHIR history of the patient'},
    {action: 'json', label: 'JSON', icon: 'pi pi-code', tooltip: 'Show the FHIR Patient as stored'},
    {action: 'fhir', label: 'FHIR API', icon: 'pi pi-external-link', tooltip: 'Open the FHIR Patient in a new tab'},
  ];

  patients = signal<PatientMaster[]>([]);
  loading = signal(false);
  rows = computed(() => patientRows(this.patients()));

  ngOnInit(): void {
    this.loading.set(true);
    this.patientApi.getPatients().subscribe({
      next: (patients) => {
        this.patients.set(patients);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onSelectPatient(row: PatientRow): void {
    this.router.navigate([row.patientId], {relativeTo: this.route});
  }

  onTool(tool: PatientTool, row: PatientRow): void {
    switch (tool) {
      case 'view':
        this.onSelectPatient(row);
        break;
      case 'history':
        this.historyDialog().open(row.patientId);
        break;
      case 'json':
        this.patientApi.getPatientFhir(row.patientId)
          .subscribe((resource) => this.jsonViewer().open(JSON.stringify(resource, null, 2)));
        break;
      case 'fhir':
        window.open(`${this.patientApi.fhirBase()}/Patient/${row.patientId}`, '_blank', 'noopener');
        break;
    }
  }
}
