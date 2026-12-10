import {IisPatient} from './patient.model';
import {patientRows} from './patient-row';

describe('patientRows', () => {
  it('flattens a patient into the values the table shows, keeping the patient', () => {
    const patient = {
      patientId: '6',
      patientNames: [{nameLast: 'Sample', nameFirst: 'Jordan'}],
      birthDate: '2018-04-15T00:00:00.000+00:00',
      sex: 'F',
    } as IisPatient;

    expect(patientRows([patient])).toEqual([{
      id: 0,
      patientId: '6',
      lastName: 'Sample',
      firstName: 'Jordan',
      birthDate: '2018-04-15T00:00:00.000+00:00',
      sex: 'F',
      patient,
    }]);
  });

  it('leaves missing values empty', () => {
    const [row] = patientRows([{patientId: '7', patientNames: [], birthDate: null} as unknown as IisPatient]);

    expect(row).toEqual(jasmine.objectContaining({lastName: '', firstName: '', birthDate: '', sex: ''}));
  });
});
