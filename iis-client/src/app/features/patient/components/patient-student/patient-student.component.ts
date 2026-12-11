import {Component, computed, input} from '@angular/core';
import {Fieldset} from 'primeng/fieldset';
import {Tag} from 'primeng/tag';
import {DataColumn, DataRow, DataTableComponent} from '@cerbeor/sandbox-ui/ui';
import {IisPatient} from '../../models/patient.model';
import {ObservationReported} from '../../models/observation.model';
import {enrollmentsOf, gradesOf, STUDENT_ID_TYPE} from '../../models/student';
import {DateFormatPipe} from '../../../../shared/pipes/date-format.pipe';
import {OrganizationLinkComponent} from '../../../organization/components/organization-link/organization-link.component';

interface GradeRow extends DataRow {
  grade: string;
  code: string;
  asOf: string;
  received: string;
}

/**
 * What school roster messages (the student VXU) reported about a patient:
 * their school, their grade level over time and their student ids.
 */
@Component({
  selector: 'app-patient-student',
  standalone: true,
  imports: [Fieldset, Tag, DataTableComponent, DateFormatPipe, OrganizationLinkComponent],
  template: `
    <div class="student-grid">
      <p-fieldset legend="Enrollment">
        @for (school of enrollments(); track $index) {
          <div class="info-grid">
            <div class="info-item">
              <span class="label">School</span>
              <span class="value"><app-organization-link [reference]="school.schoolOrganizationId" /></span>
            </div>
            <div class="info-item">
              <span class="label">School Year</span>
              <span class="value">{{ school.schoolYear || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Enrollment</span>
              <span class="value">
                @if (school.enrollmentStart || school.enrollmentEnd) {
                  {{ (school.enrollmentStart | iisDate) || '…' }} – {{ (school.enrollmentEnd | iisDate) || '…' }}
                } @else {
                  -
                }
              </span>
            </div>
            <div class="info-item">
              <span class="label">Reported By</span>
              <span class="value"><app-organization-link [reference]="patient().managingOrganizationId" /></span>
            </div>
          </div>
        } @empty {
          <p class="text-muted">No school reported.</p>
        }
      </p-fieldset>

      <p-fieldset legend="Grade Level">
        @if (currentGrade(); as grade) {
          <div class="current-grade">
            <span class="grade-label">{{ grade.valueLabel || grade.valueCode }}</span>
            @if (grade.valueLabel && grade.valueCode) {
              <p-tag [value]="grade.valueCode" severity="secondary" [rounded]="true" />
            }
            @if (grade.observationDate) {
              <span class="text-muted">as of {{ grade.observationDate | iisDate:'long' }}</span>
            }
          </div>
          @if (gradeRows().length > 1) {
            <h4>History</h4>
            <sui-data-table [rows]="gradeRows()" [columns]="gradeColumns" [paginated]="gradeRows().length > 10">
              <ng-template #cell let-row let-column="column">
                @if (column.field === 'asOf' || column.field === 'received') {
                  {{ (row[column.field] | iisDate) || '—' }}
                } @else {
                  {{ row[column.field] || '—' }}
                }
              </ng-template>
            </sui-data-table>
          }
        } @else {
          <p class="text-muted">No grade reported.</p>
        }
      </p-fieldset>

      <p-fieldset legend="Student Identifiers">
        @for (id of studentIds(); track $index) {
          <div class="info-grid">
            <div class="info-item">
              <span class="label">Student ID</span>
              <span class="value mono">{{ id.value }}</span>
            </div>
            <div class="info-item">
              <span class="label">Assigned By</span>
              <span class="value">{{ id.system || '-' }}</span>
            </div>
          </div>
        } @empty {
          <p class="text-muted">No student id (PID-3 of type {{ studentIdType }}) reported.</p>
        }
      </p-fieldset>
    </div>
  `,
  styles: `
    .student-grid { display: flex; flex-direction: column; gap: 1rem; }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 1rem;
    }
    .info-grid + .info-grid {
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid var(--p-content-border-color);
    }
    .info-item {
      .label { display: block; font-size: 0.75rem; color: var(--p-text-muted-color); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.125rem; }
      .value { font-size: 0.9rem; }
    }
    .mono { font-family: var(--font-mono, monospace); }
    .current-grade {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .grade-label { font-size: 1.25rem; font-weight: 600; }
    .text-muted { color: var(--p-text-muted-color); margin: 0; }
    h4 { margin: 1rem 0 0.5rem; font-size: 0.9rem; }
  `,
})
export class PatientStudentComponent {
  patient = input.required<IisPatient>();
  /** For a golden record, the records merged into it, which carry the school. */
  records = input<IisPatient[]>([]);
  isGolden = input(true);
  observations = input<ObservationReported[]>([]);

  readonly studentIdType = STUDENT_ID_TYPE;
  readonly gradeColumns: DataColumn[] = [
    {field: 'grade', header: 'Grade'},
    {field: 'code', header: 'Code', mono: true, width: '6rem'},
    {field: 'asOf', header: 'As Of'},
    {field: 'received', header: 'Received'},
  ];

  enrollments = computed(() => enrollmentsOf(this.patient(), this.records(), this.isGolden()));
  grades = computed(() => gradesOf(this.observations()));
  currentGrade = computed(() => this.grades()[0] ?? null);
  gradeRows = computed<GradeRow[]>(() =>
    this.grades().map((o, index) => ({
      id: index,
      grade: o.valueLabel || o.valueCode,
      code: o.valueCode,
      asOf: o.observationDate ?? '',
      received: o.reportedDate ?? '',
    })),
  );
  studentIds = computed(() =>
    (this.patient().businessIdentifiers ?? []).filter((id) => id.type === STUDENT_ID_TYPE),
  );
}
