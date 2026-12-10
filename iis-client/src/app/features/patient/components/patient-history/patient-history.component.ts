import {Component, computed, inject, input, signal, viewChild} from '@angular/core';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {DatePipe} from '@angular/common';
import {catchError, forkJoin, map, Observable, of, switchMap} from 'rxjs';
import {Button} from 'primeng/button';
import {Dialog} from 'primeng/dialog';
import {DataColumn, DataRow, DataTableComponent, JsonViewerDialogComponent} from '@cerbeor/sandbox-ui/ui';
import {MessageReceived} from '../../../message/models/message.model';
import {MessageApiService} from '../../../message/services/message-api.service';
import {MessageDetailComponent} from '../../../message/components/message-detail/message-detail.component';
import {fhirVersionRows, FhirVersionRow} from '../../models/fhir-history.model';
import {PatientApiService} from '../../services/patient-api.service';

interface MessageRow extends DataRow {
  messageReceivedId: number;
  reportedDate: string;
  categoryRequest: string;
  message: MessageReceived;
}

const DATE_TIME = 'MM/dd/yyyy HH:mm:ss';

/**
 * What happened to a patient: the HL7v2 messages that reported it (for a
 * golden record, those of every record merged into it) and the versions of
 * its FHIR Patient.
 */
@Component({
  selector: 'app-patient-history',
  standalone: true,
  imports: [Button, Dialog, DataTableComponent, JsonViewerDialogComponent, MessageDetailComponent, DatePipe],
  template: `
    <section class="history-section">
      <h3>Messages ({{ messageRows().length }})</h3>
      <sui-data-table
        [rows]="messageRows()"
        [columns]="messageColumns"
        [loading]="loadingMessages()"
        [paginated]="messageRows().length > 10"
        emptyMessage="No messages found for this patient."
        loadingMessage="Loading messages…"
        (rowSelect)="viewMessage($event.message)"
      >
        <ng-template #cell let-row let-column="column">
          @if (column.field === 'reportedDate') {
            {{ (row.reportedDate | date: dateTime) || '—' }}
          } @else {
            {{ row[column.field] || '—' }}
          }
        </ng-template>
        <ng-template #actions let-row>
          <p-button icon="pi pi-eye" [rounded]="true" [text]="true" size="small" ariaLabel="View message" (onClick)="viewMessage(row.message)" />
        </ng-template>
      </sui-data-table>
    </section>

    <section class="history-section">
      <div class="section-header">
        <h3>FHIR Versions ({{ versionRows().length }})</h3>
        <a [href]="fhirHistoryUrl()" target="_blank" rel="noopener">
          <p-button label="Open FHIR History" icon="pi pi-external-link" severity="secondary" [outlined]="true" size="small" />
        </a>
      </div>
      <sui-data-table
        [rows]="versionRows()"
        [columns]="versionColumns"
        [loading]="loadingVersions()"
        [paginated]="versionRows().length > 10"
        emptyMessage="No FHIR versions found for this patient."
        loadingMessage="Loading versions…"
        (rowSelect)="viewVersion($event)"
      >
        <ng-template #cell let-row let-column="column">
          @if (column.field === 'lastUpdated') {
            {{ (row.lastUpdated | date: dateTime) || '—' }}
          } @else {
            {{ row[column.field] || '—' }}
          }
        </ng-template>
        <ng-template #actions let-row>
          <p-button icon="pi pi-code" [rounded]="true" [text]="true" size="small" ariaLabel="Show version" (onClick)="viewVersion(row)" />
        </ng-template>
      </sui-data-table>
    </section>

    <p-dialog header="Message Detail" [(visible)]="messageDialogVisible" [modal]="true" [style]="{ width: '800px', maxHeight: '80vh' }">
      <app-message-detail [message]="selectedMessage()" />
    </p-dialog>
    <sui-json-viewer-dialog [header]="versionHeader()" />
  `,
  styles: `
    .history-section + .history-section { margin-top: 1.5rem; }
    h3 { margin: 0 0 0.5rem; font-size: 1rem; }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
      h3 { margin: 0; }
    }
  `,
})
export class PatientHistoryComponent {
  private messageApi = inject(MessageApiService);
  private patientApi = inject(PatientApiService);

  patientId = input.required<string>();
  /** A golden record's messages are those of the records merged into it. */
  isGolden = input(true);

  readonly jsonViewer = viewChild.required(JsonViewerDialogComponent);

  readonly dateTime = DATE_TIME;
  readonly messageColumns: DataColumn[] = [
    {field: 'messageReceivedId', header: 'ID', mono: true, width: '6rem'},
    {field: 'reportedDate', header: 'Received'},
    {field: 'categoryRequest', header: 'Category'},
  ];
  readonly versionColumns: DataColumn[] = [
    {field: 'versionId', header: 'Version', mono: true, width: '6rem'},
    {field: 'lastUpdated', header: 'Last Updated'},
    {field: 'operation', header: 'Operation'},
  ];

  messages = signal<MessageReceived[]>([]);
  versions = signal<FhirVersionRow[]>([]);
  loadingMessages = signal(false);
  loadingVersions = signal(false);
  selectedMessage = signal<MessageReceived | null>(null);
  messageDialogVisible = signal(false);
  versionHeader = signal('FHIR Patient');

  messageRows = computed<MessageRow[]>(() =>
    this.messages().map((message, index) => ({
      id: index,
      messageReceivedId: message.messageReceivedId,
      reportedDate: message.reportedDate ?? '',
      categoryRequest: message.categoryRequest,
      message,
    })),
  );
  versionRows = this.versions.asReadonly();
  fhirHistoryUrl = computed(() => `${this.patientApi.fhirBase()}/Patient/${this.patientId()}/_history`);

  constructor() {
    const subject = toObservable(computed(() => ({patientId: this.patientId(), isGolden: this.isGolden()})));
    subject.pipe(
      switchMap(({patientId, isGolden}) => {
        this.loadingMessages.set(true);
        return this.messagesOf(patientId, isGolden);
      }),
      takeUntilDestroyed(),
    ).subscribe((messages) => {
      this.messages.set(messages);
      this.loadingMessages.set(false);
    });
    subject.pipe(
      switchMap(({patientId}) => {
        this.loadingVersions.set(true);
        return this.patientApi.getPatientHistory(patientId).pipe(
          map((bundle) => fhirVersionRows(bundle)),
          catchError(() => of([])),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe((versions) => {
      this.versions.set(versions);
      this.loadingVersions.set(false);
    });
  }

  viewMessage(message: MessageReceived): void {
    this.selectedMessage.set(message);
    this.messageDialogVisible.set(true);
  }

  viewVersion(row: FhirVersionRow): void {
    this.versionHeader.set(`FHIR Patient, version ${row.versionId}`);
    this.jsonViewer().open(JSON.stringify(row.resource, null, 2));
  }

  /** Newest first; the patient's own when its related records cannot be read. */
  private messagesOf(patientId: string, isGolden: boolean): Observable<MessageReceived[]> {
    const ids$ = isGolden
      ? this.patientApi.getRelatedPatients(patientId, true).pipe(
          map((related) => [...new Set([patientId, ...related.map((p) => p.patientId)])]),
          catchError(() => of([patientId])),
        )
      : of([patientId]);
    return ids$.pipe(
      switchMap((ids) => forkJoin(ids.map((id) => this.messageApi.getPatientMessages(id).pipe(catchError(() => of([])))))),
      map((results) => results.flat().sort((a, b) =>
        new Date(b.reportedDate ?? 0).getTime() - new Date(a.reportedDate ?? 0).getTime())),
    );
  }
}
