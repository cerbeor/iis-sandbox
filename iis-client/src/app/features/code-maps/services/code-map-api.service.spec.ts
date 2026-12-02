import {aCode, createHttpHarness} from '@cerbeor/sandbox-ui/testing';
import {firstValueFrom} from 'rxjs';
import {CodeMapApiService} from './code-map-api.service';

describe('CodeMapApiService', () => {
  it('reads the codebase into codesets keyed by type and value', async () => {
    const h = createHttpHarness(CodeMapApiService);

    const codeMap = firstValueFrom(h.service.getCodeMaps());
    h.expectOne('GET', '/iis/rest/code-maps').flush({
      codesets: [{label: 'Vaccination CVX Code', type: 'VACCINATION_CVX_CODE', code: [aCode()]}],
    });

    expect((await codeMap)['VACCINATION_CVX_CODE']['08'].label).toBe('Hep B, adolescent or pediatric');
    h.verify();
  });

  it('searches the codes of one table', async () => {
    const h = createHttpHarness(CodeMapApiService);

    const codes = firstValueFrom(h.service.searchCodesByTable('BODY_ROUTE'));
    h.expectOne('GET', '/iis/rest/code-maps/search?tableName=BODY_ROUTE').flush([aCode({value: 'IM'})]);

    expect((await codes).length).toBe(1);
    h.verify();
  });
});
