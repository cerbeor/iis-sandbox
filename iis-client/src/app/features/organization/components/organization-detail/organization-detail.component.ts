import {Component, inject, OnInit, signal, viewChild} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {TabsModule} from 'primeng/tabs';
import {Fieldset} from 'primeng/fieldset';
import {Tag} from 'primeng/tag';
import {Button} from 'primeng/button';
import {TableModule} from 'primeng/table';
import {JsonViewerDialogComponent, LoadingSpinnerComponent} from '@cerbeor/sandbox-ui/ui';
import {IisOrganization} from '../../models/organization.model';
import {OrganizationApiService} from '../../services/organization-api.service';
import {IisPatient} from '../../../patient/models/patient.model';
import {PatientListComponent} from '../../../patient/components/patient-list/patient-list.component';
import {TenantContextService} from '../../../../core/services/tenant-context.service';
import {DateFormatPipe} from '../../../../shared/pipes/date-format.pipe';
import {OrganizationLinkComponent} from '../organization-link/organization-link.component';
import {OrganizationFhirLinksComponent} from '../organization-fhir-links/organization-fhir-links.component';

@Component({
  selector: 'app-organization-detail',
  standalone: true,
  imports: [
    TabsModule,
    Fieldset,
    Tag,
    Button,
    TableModule,
    LoadingSpinnerComponent,
    JsonViewerDialogComponent,
    PatientListComponent,
    DateFormatPipe,
    OrganizationLinkComponent,
    OrganizationFhirLinksComponent,
  ],
  template: `
    @if (loading()) {
      <sui-loading-spinner />
    } @else if (organization(); as org) {
      <div class="organization-detail">
        <div class="page-header">
          <div>
            <h1>{{ org.name || 'Organization ' + org.organizationId }}</h1>
            <span class="organization-id">
              ID: {{ org.organizationId }}
              @for (type of org.types; track type) {
                <p-tag [value]="type" severity="info" [rounded]="true" />
              }
              @if (students().length) {
                <p-tag value="School" severity="success" [rounded]="true" />
              }
            </span>
          </div>
          <div class="header-actions">
            <p-button label="JSON" icon="pi pi-code" severity="secondary" [outlined]="true" (onClick)="showFhirResource()" />
            <p-button label="History" icon="pi pi-clock" severity="secondary" [outlined]="true" (onClick)="showHistory()" />
            <p-button label="Back" icon="pi pi-arrow-left" severity="secondary" [outlined]="true" (onClick)="goBack()" />
          </div>
        </div>

        <p-tabs value="0">
          <p-tablist>
            <p-tab value="0">Details</p-tab>
            <p-tab value="1">Managed Patients ({{ managedPatients().length }})</p-tab>
            <p-tab value="2">Students ({{ students().length }})</p-tab>
            <p-tab value="3">FHIR API</p-tab>
          </p-tablist>
          <p-tabpanels>
            <p-tabpanel value="0">
              <div class="details-grid">
                <p-fieldset legend="Organization">
                  <div class="info-grid">
                    <div class="info-item">
                      <span class="label">Name</span>
                      <span class="value">{{ org.name || '-' }}</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Type</span>
                      <span class="value">{{ org.types.join(', ') || '-' }}</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Active</span>
                      <span class="value">{{ org.active === null ? '-' : org.active ? 'Yes' : 'No' }}</span>
                    </div>
                    <div class="info-item">
                      <span class="label">Part Of</span>
                      <span class="value"><app-organization-link [reference]="org.partOfId" /></span>
                    </div>
                    <div class="info-item">
                      <span class="label">Last Updated</span>
                      <span class="value">{{ org.updatedDate | iisDate:'long' }}</span>
                    </div>
                  </div>
                </p-fieldset>

                @if (org.addresses.length) {
                  <p-fieldset legend="Address">
                    @for (addr of org.addresses; track $index) {
                      <div class="info-grid">
                        <div class="info-item">
                          <span class="label">Address</span>
                          <span class="value">{{ addr.addressLine1 }} {{ addr.addressLine2 }}</span>
                        </div>
                        <div class="info-item">
                          <span class="label">City / State / Zip</span>
                          <span class="value">{{ addr.addressCity }}, {{ addr.addressState }} {{ addr.addressZip }}</span>
                        </div>
                      </div>
                    }
                  </p-fieldset>
                }

                @if (org.phones.length) {
                  <p-fieldset legend="Telecom">
                    <div class="info-grid">
                      @for (phone of org.phones; track $index) {
                        <div class="info-item">
                          <span class="label">{{ phone.phoneType || 'Phone' }}</span>
                          <span class="value">{{ phone.phoneNumber }}</span>
                        </div>
                      }
                    </div>
                  </p-fieldset>
                }

                @if (org.businessIdentifiers.length) {
                  <p-fieldset legend="Identifiers">
                    <p-table [value]="org.businessIdentifiers" styleClass="p-datatable-sm">
                      <ng-template #header>
                        <tr><th>System</th><th>Value</th><th>Type</th></tr>
                      </ng-template>
                      <ng-template #body let-id>
                        <tr><td>{{ id.system }}</td><td>{{ id.value }}</td><td>{{ id.type }}</td></tr>
                      </ng-template>
                    </p-table>
                  </p-fieldset>
                }
              </div>
            </p-tabpanel>

            <p-tabpanel value="1">
              <p class="tab-note">Reported patients whose managing organization this is.</p>
              <app-patient-list [patients]="managedPatients()" (selected)="viewPatient($event)" />
            </p-tabpanel>

            <p-tabpanel value="2">
              <p class="tab-note">Reported students whose school this is, from school roster messages.</p>
              <app-patient-list [patients]="students()" (selected)="viewPatient($event)" />
            </p-tabpanel>

            <p-tabpanel value="3">
              <app-organization-fhir-links [organizationId]="org.organizationId" />
            </p-tabpanel>
          </p-tabpanels>
        </p-tabs>
      </div>
    }
    <sui-json-viewer-dialog [header]="jsonHeader()" />
  `,
  styles: `
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.25rem;
      h1 { margin: 0 0 0.25rem; }
    }
    .header-actions { display: flex; gap: 0.5rem; }
    .organization-id {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      color: var(--p-text-muted-color);
    }
    .details-grid { display: flex; flex-direction: column; gap: 1rem; }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 1rem;
    }
    .info-item {
      .label { display: block; font-size: 0.75rem; color: var(--p-text-muted-color); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.125rem; }
      .value { font-size: 0.9rem; }
    }
    .tab-note { margin: 0 0 0.75rem; font-size: 0.85rem; color: var(--p-text-muted-color); }
  `,
})
export class OrganizationDetailComponent implements OnInit {
  private organizationApi = inject(OrganizationApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tenantContext = inject(TenantContextService);

  readonly jsonViewer = viewChild.required(JsonViewerDialogComponent);

  organization = signal<IisOrganization | null>(null);
  managedPatients = signal<IisPatient[]>([]);
  students = signal<IisPatient[]>([]);
  loading = signal(true);
  jsonHeader = signal('FHIR Organization');

  ngOnInit(): void {
    // a link to another organization (Part Of) reuses this component: reload on each id
    this.route.paramMap.subscribe((params) => this.load(params.get('organizationId')!));
  }

  private load(organizationId: string): void {
    this.loading.set(true);
    this.managedPatients.set([]);
    this.students.set([]);
    this.organizationApi.getOrganization(organizationId).subscribe({
      next: (organization) => {
        this.organization.set(organization);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.organizationApi.getManagedPatients(organizationId).subscribe((patients) => this.managedPatients.set(patients));
    this.organizationApi.getStudents(organizationId).subscribe((students) => this.students.set(students));
  }

  showFhirResource(): void {
    this.organizationApi.getOrganizationFhir(this.organization()!.organizationId).subscribe((resource) => {
      this.jsonHeader.set('FHIR Organization');
      this.jsonViewer().open(JSON.stringify(resource, null, 2));
    });
  }

  showHistory(): void {
    this.organizationApi.getOrganizationHistory(this.organization()!.organizationId).subscribe((bundle) => {
      this.jsonHeader.set('FHIR Organization History');
      this.jsonViewer().open(JSON.stringify(bundle, null, 2));
    });
  }

  /** The lists hold reported records: open them as such. */
  viewPatient(patient: IisPatient): void {
    this.router.navigate(
      ['/t', this.tenantContext.tenantName(), 'patients', patient.patientId],
      {queryParams: {asNonGolden: true}},
    );
  }

  goBack(): void {
    this.router.navigate(['/t', this.tenantContext.tenantName(), 'organizations']);
  }
}
