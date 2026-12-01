import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ShellComponent} from '@cerbeor/sandbox-ui/layout';
import {Tag} from 'primeng/tag';
import {Tooltip} from 'primeng/tooltip';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {getActiveFlavors, ProcessingFlavor} from '../../../features/tenant/models/flavor.model';
import {TenantApiService} from '../../../features/tenant/services/tenant-api.service';

/** IIS's frame: the shared shell, plus the FHIR version and the tenant's processing flavors. */
@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [ShellComponent, Tag, Tooltip],
  template: `
    <sui-shell title="IIS Sandbox" icon="pi pi-database">
      <span topbarStart class="topbar-extras">
        <p-tag value="FHIR R4" severity="info" />
        @for (flavor of activeFlavors(); track flavor.key) {
          <p-tag
            [value]="flavor.key"
            severity="success"
            [rounded]="true"
            [pTooltip]="flavor.behaviorDescription"
            tooltipPosition="bottom"
          />
        }
      </span>
    </sui-shell>
  `,
  styles: `
    .topbar-extras {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
  `,
})
export class MainLayoutComponent implements OnInit {
  private readonly tenantContext = inject(TenantContextService);
  private readonly tenantApi = inject(TenantApiService);

  private readonly allFlavors = signal<ProcessingFlavor[]>([]);

  readonly activeFlavors = computed(() => {
    const name = this.tenantContext.tenantName();
    if (!name) return [];
    const active = getActiveFlavors(name, this.allFlavors());
    return this.allFlavors().filter((flavor) => active.has(flavor.key));
  });

  ngOnInit(): void {
    this.tenantApi.getFlavors().subscribe({
      next: (flavors) => this.allFlavors.set(flavors),
    });
  }
}
