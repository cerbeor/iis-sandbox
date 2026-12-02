import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {FhirRestClientComponent} from '@cerbeor/sandbox-ui/fhir';
import {TenantContextService} from '../../../../core/services/tenant-context.service';
import {environment} from '../../../../../environments/environment';

/** FHIR REST test client against the current tenant's FHIR server. */
@Component({
  selector: 'app-fhir-rest-test-client',
  imports: [FhirRestClientComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fhir-rest-test-client">
      <h1>FHIR REST Test Client (BETA)</h1>
      @if (baseUrl(); as base) {
        <sui-fhir-rest-client [baseUrl]="base" />
      }
    </div>
  `,
  styles: `
    .fhir-rest-test-client {
      max-width: 960px;
    }
  `,
})
export class FhirRestTestClientComponent {
  private readonly tenantContext = inject(TenantContextService);

  readonly baseUrl = computed(() => {
    const tenant = this.tenantContext.tenantName();
    return tenant ? `${environment.apiBaseUrl}/fhir/${tenant}` : null;
  });
}
