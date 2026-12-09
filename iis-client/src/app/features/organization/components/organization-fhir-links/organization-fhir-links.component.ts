import {Component, computed, inject, input} from '@angular/core';
import {OrganizationApiService} from '../../services/organization-api.service';

/** FHIR API shortcuts for an organization, like the patient's FHIR API tab. */
@Component({
  selector: 'app-organization-fhir-links',
  standalone: true,
  template: `
    <div class="fhir-links">
      <h3>FHIR API Shortcuts</h3>
      <div class="link-list">
        @for (link of links(); track link.label) {
          <div class="link-item">
            <span class="link-label">{{ link.label }}:</span>
            <a [href]="link.url" target="_blank" rel="noopener" class="link-url">{{ link.url }}</a>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    h3 { margin: 0.5rem 0; }
    .link-list { display: flex; flex-direction: column; gap: 0.5rem; }
    .link-item { display: flex; gap: 0.5rem; align-items: baseline; flex-wrap: wrap; }
    .link-label { font-size: 0.875rem; font-weight: 500; white-space: nowrap; }
    .link-url { font-size: 0.85rem; word-break: break-all; }
  `,
})
export class OrganizationFhirLinksComponent {
  private organizationApi = inject(OrganizationApiService);

  organizationId = input.required<string>();

  links = computed(() => {
    const base = this.organizationApi.fhirBase();
    const id = this.organizationId();
    return [
      {label: 'FHIR Resource', url: `${base}/Organization/${id}`},
      {label: 'History', url: `${base}/Organization/${id}/_history`},
      {label: 'Managed Patients', url: `${base}/Patient?organization=Organization/${id}`},
      {label: 'Child Organizations', url: `${base}/Organization?partof=Organization/${id}`},
    ];
  });
}
