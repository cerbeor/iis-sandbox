import {Component, signal} from '@angular/core';
import {Dialog} from 'primeng/dialog';
import {PatientHistoryComponent} from '../patient-history/patient-history.component';

/** The history of a patient, for pages that list patients rather than show one. */
@Component({
  selector: 'app-patient-history-dialog',
  standalone: true,
  imports: [Dialog, PatientHistoryComponent],
  template: `
    <p-dialog header="Patient History" [(visible)]="visible" [modal]="true" [style]="{ width: '900px', maxHeight: '85vh' }">
      @if (visible() && patientId()) {
        <app-patient-history [patientId]="patientId()" />
      }
    </p-dialog>
  `,
})
export class PatientHistoryDialogComponent {
  visible = signal(false);
  patientId = signal('');

  open(patientId: string): void {
    this.patientId.set(patientId);
    this.visible.set(true);
  }
}
