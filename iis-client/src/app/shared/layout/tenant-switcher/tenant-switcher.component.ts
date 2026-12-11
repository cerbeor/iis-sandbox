import {ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {ButtonModule} from 'primeng/button';
import {Select, SelectModule} from 'primeng/select';
import {TooltipModule} from 'primeng/tooltip';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {ProcessingFlavor} from '../../../features/tenant/models/flavor.model';
import {Tenant} from '../../../features/tenant/models/tenant.model';
import {TenantApiService} from '../../../features/tenant/services/tenant-api.service';
import {TenantCreateDialogComponent} from '../../../features/tenant/components/tenant-create-dialog/tenant-create-dialog.component';
import {tenantSwitchCommands} from './tenant-url';

interface TenantOption {
  label: string;
  value: string;
}

/**
 * The top bar's tenant, as in EHR: a dropdown of the user's tenants ending
 * with a "New tenant" entry, next to a button opening the tenant's dashboard.
 * Picking one only navigates (see tenant-url.ts): the url stays the source of
 * truth for the tenant.
 */
@Component({
  selector: 'app-tenant-switcher',
  imports: [FormsModule, RouterLink, ButtonModule, SelectModule, TooltipModule, TenantCreateDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tenant-switcher" aria-label="Current tenant">
      <p-select
        #tenantSelect
        class="tenant-select"
        [options]="options()"
        optionLabel="label"
        optionValue="value"
        [ngModel]="tenantName()"
        (ngModelChange)="select($event)"
        (onShow)="loadTenants()"
        placeholder="Select a tenant"
        [filter]="options().length > 8"
        filterBy="label"
        appendTo="body"
        size="small"
        ariaLabel="Tenant"
        emptyMessage="No tenant yet"
      >
        <ng-template #selectedItem let-option>
          @if (option) {
            <span class="tenant-value"><i class="pi pi-building"></i>{{ option.label }}</span>
          }
        </ng-template>
        <ng-template #footer>
          <div class="tenant-footer">
            <p-button
              label="New tenant"
              icon="pi pi-plus"
              [text]="true"
              size="small"
              [fluid]="true"
              (onClick)="openCreateDialog()"
            />
          </div>
        </ng-template>
      </p-select>
      @if (tenantName()) {
        <a
          pButton
          class="tenant-open"
          [routerLink]="['/t', tenantName(), 'dashboard']"
          [text]="true"
          size="small"
          pTooltip="Open the tenant"
          tooltipPosition="bottom"
          aria-label="Open the tenant"
        ><i class="pi pi-arrow-right" pButtonIcon></i></a>
      }
    </nav>
    <app-tenant-create-dialog [flavors]="flavors()" (created)="onCreated($event)" />
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .tenant-switcher {
      display: flex;
      align-items: center;
      gap: 0.1rem;
      min-width: 0;
    }
    .tenant-select {
      width: 15rem;
      max-width: 26vw;
      min-width: 7rem;
    }
    .tenant-value {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      i { color: var(--p-primary-color); }
    }
    .tenant-open { color: var(--p-primary-color); }
    .tenant-footer {
      padding: 0.25rem;
      border-top: 1px solid var(--p-content-border-color);
    }
  `,
})
export class TenantSwitcherComponent {
  private readonly tenantApi = inject(TenantApiService);
  private readonly tenantContext = inject(TenantContextService);
  private readonly router = inject(Router);

  /** For the "New tenant" dialog, which offers them beside the name. */
  readonly flavors = input<ProcessingFlavor[]>([]);

  private readonly tenantSelect = viewChild.required<Select>('tenantSelect');
  private readonly createDialog = viewChild.required(TenantCreateDialogComponent);

  protected readonly tenantName = computed(() => this.tenantContext.tenantName() || null);
  private readonly tenants = signal<Tenant[]>([]);

  /** The user's tenants by name; the current one is offered even before the list loads. */
  protected readonly options = computed<TenantOption[]>(() => {
    const names = this.tenants().map((t) => t.organizationName);
    const current = this.tenantName();
    if (current && !names.includes(current)) {
      names.push(current);
    }
    return names
      .sort((a, b) => a.localeCompare(b, undefined, {sensitivity: 'base'}))
      .map((name) => ({label: name, value: name}));
  });

  constructor() {
    this.loadTenants();
  }

  /** Also when the list opens, so that tenants created elsewhere show up. */
  loadTenants(): void {
    this.tenantApi.getTenants().subscribe({next: (tenants) => this.tenants.set(tenants)});
  }

  protected select(tenantName: string | null): void {
    if (!tenantName || tenantName === this.tenantName()) return;
    void this.router.navigate(tenantSwitchCommands(this.router.url, tenantName));
  }

  protected openCreateDialog(): void {
    this.tenantSelect().hide();
    this.createDialog().open();
  }

  /** The new tenant becomes the context, on its dashboard. */
  protected onCreated(tenantName: string): void {
    this.loadTenants();
    void this.router.navigate(['/t', tenantName, 'dashboard']);
  }
}
