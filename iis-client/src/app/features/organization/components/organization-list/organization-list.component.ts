import {Component, computed, inject, OnInit, signal, viewChild} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {Button} from 'primeng/button';
import {
  DataColumn,
  DataRow,
  DataTableComponent,
  JsonViewerDialogComponent,
  RecordTool,
  RecordToolsComponent,
} from '@cerbeor/sandbox-ui/ui';
import {IisOrganization} from '../../models/organization.model';
import {OrganizationApiService} from '../../services/organization-api.service';

type OrganizationTool = 'view' | 'history' | 'json' | 'fhir';

/** An organization flattened to the values the table shows, sorts and searches. */
export interface OrganizationRow extends DataRow {
  organizationId: string;
  name: string;
  identifiers: string;
  types: string;
  location: string;
}

export function organizationRows(organizations: IisOrganization[]): OrganizationRow[] {
  return organizations.map((organization, index) => ({
    id: index,
    organizationId: organization.organizationId,
    name: organization.name ?? '',
    identifiers: organization.businessIdentifiers.map((identifier) => identifier.value).filter(Boolean).join(', '),
    types: organization.types.join(', '),
    location: organization.addresses
      .map((address) => [address.addressCity, address.addressState].filter(Boolean).join(', '))
      .filter(Boolean)
      .join('; '),
  }));
}

@Component({
  selector: 'app-organization-list',
  standalone: true,
  imports: [Button, DataTableComponent, RecordToolsComponent, JsonViewerDialogComponent],
  template: `
    <div class="organization-list">
      <h1>Organizations</h1>

      <sui-data-table
        [rows]="rows()"
        [columns]="columns"
        [loading]="loading()"
        [searchFields]="searchFields"
        searchPlaceholder="Search organizations..."
        emptyMessage="No organizations found."
        loadingMessage="Loading organizations…"
      >
        <ng-template #actions let-row>
          <p-button icon="pi pi-eye" [rounded]="true" [text]="true" size="small" ariaLabel="View organization" (onClick)="onSelectOrganization(row)" />
        </ng-template>
        <ng-template #expansion let-row>
          <sui-record-tools [tools]="tools" (toolSelect)="onTool($event, row)" />
        </ng-template>
      </sui-data-table>

      <sui-json-viewer-dialog [header]="jsonHeader()" />
    </div>
  `,
  styles: `
    h1 { margin: 0 0 1rem; }
  `,
})
export class OrganizationListComponent implements OnInit {
  private organizationApi = inject(OrganizationApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly jsonViewer = viewChild.required(JsonViewerDialogComponent);

  readonly columns: DataColumn[] = [
    {field: 'organizationId', header: 'ID', mono: true, width: '7rem'},
    {field: 'name', header: 'Name'},
    {field: 'identifiers', header: 'Identifiers', mono: true},
    {field: 'types', header: 'Type'},
    {field: 'location', header: 'Location'},
  ];
  readonly searchFields = ['organizationId', 'name', 'identifiers', 'types', 'location'];
  readonly tools: RecordTool<OrganizationTool>[] = [
    {action: 'view', label: 'View', icon: 'pi pi-eye', tooltip: 'Open the organization, with its patients and students'},
    {action: 'history', label: 'History', icon: 'pi pi-clock', tooltip: 'Show the FHIR history of the organization'},
    {action: 'json', label: 'JSON', icon: 'pi pi-code', tooltip: 'Show the FHIR Organization as stored'},
    {action: 'fhir', label: 'FHIR API', icon: 'pi pi-external-link', tooltip: 'Open the FHIR Organization in a new tab'},
  ];

  organizations = signal<IisOrganization[]>([]);
  loading = signal(false);
  rows = computed(() => organizationRows(this.organizations()));
  jsonHeader = signal('FHIR Organization');

  ngOnInit(): void {
    this.loading.set(true);
    this.organizationApi.getOrganizations().subscribe({
      next: (organizations) => {
        this.organizations.set(organizations);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onSelectOrganization(row: OrganizationRow): void {
    this.router.navigate([row.organizationId], {relativeTo: this.route});
  }

  onTool(tool: OrganizationTool, row: OrganizationRow): void {
    switch (tool) {
      case 'view':
        this.onSelectOrganization(row);
        break;
      case 'history':
        this.organizationApi.getOrganizationHistory(row.organizationId)
          .subscribe((bundle) => this.showJson('FHIR Organization History', bundle));
        break;
      case 'json':
        this.organizationApi.getOrganizationFhir(row.organizationId)
          .subscribe((resource) => this.showJson('FHIR Organization', resource));
        break;
      case 'fhir':
        window.open(`${this.organizationApi.fhirBase()}/Organization/${row.organizationId}`, '_blank', 'noopener');
        break;
    }
  }

  private showJson(header: string, json: unknown): void {
    this.jsonHeader.set(header);
    this.jsonViewer().open(JSON.stringify(json, null, 2));
  }
}
