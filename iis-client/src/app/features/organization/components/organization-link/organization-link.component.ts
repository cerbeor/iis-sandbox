import {Component, computed, effect, inject, input, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {organizationIdOf} from '../../models/organization.model';
import {OrganizationApiService} from '../../services/organization-api.service';
import {TenantContextService} from '../../../../core/services/tenant-context.service';

/**
 * Link to the page of an organization given by reference ("Organization/12"), labelled with its
 * name once read; the reference itself until then, or when it cannot be read. A dash when there is
 * no reference.
 */
@Component({
  selector: 'app-organization-link',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (organizationId(); as id) {
      <a [routerLink]="['/t', tenantContext.tenantName(), 'organizations', id]">{{ name() || reference() }}</a>
    } @else {
      {{ reference() || '-' }}
    }
  `,
})
export class OrganizationLinkComponent {
  private organizationApi = inject(OrganizationApiService);
  protected tenantContext = inject(TenantContextService);

  reference = input<string | null | undefined>(null);

  organizationId = computed(() => organizationIdOf(this.reference()));
  name = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const id = this.organizationId();
      this.name.set(null);
      if (!id) {
        return;
      }
      const subscription = this.organizationApi.getOrganization(id).subscribe({
        next: (organization) => this.name.set(organization.name),
        error: () => this.name.set(null),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }
}
