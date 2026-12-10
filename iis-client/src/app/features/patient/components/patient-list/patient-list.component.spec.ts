import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {IisPatient} from '../../models/patient.model';
import {PatientListComponent} from './patient-list.component';

const PATIENTS = [
  {patientId: '6', patientNames: [{nameLast: 'Sample', nameFirst: 'Jordan'}], birthDate: '2018-04-15T12:00:00Z', sex: 'F'},
  {patientId: '8', patientNames: [{nameLast: 'Rivera', nameFirst: 'Alex'}], birthDate: null, sex: 'M'},
] as unknown as IisPatient[];

describe('PatientListComponent', () => {
  async function render() {
    const h = await renderComponent(PatientListComponent, {inputs: {patients: PATIENTS}});
    const selected: IisPatient[] = [];
    h.component.selected.subscribe((patient) => selected.push(patient));
    return {h, selected};
  }

  it('shows a row per patient, with the birth date formatted and a dash when absent', async () => {
    const {h} = await render();

    const cells = h.queryAll<HTMLElement>('tbody tr').map((row) =>
      [...row.querySelectorAll('td')].map((td) => td.textContent?.trim()));
    expect(cells[0].slice(0, 5)).toEqual(['6', 'Sample', 'Jordan', '04/15/2018', 'F']);
    expect(cells[1][3]).toBe('—');
  });

  it('selects a patient once from its view button', async () => {
    const {h, selected} = await render();

    h.queryAll<HTMLButtonElement>('button[aria-label="View patient"]')[1].click();
    h.detectChanges();

    expect(selected).toEqual([PATIENTS[1]]);
  });

  it('selects a patient from a click on its row', async () => {
    const {h, selected} = await render();

    h.queryAll<HTMLElement>('tbody tr')[0].click();
    h.detectChanges();

    expect(selected).toEqual([PATIENTS[0]]);
  });
});
