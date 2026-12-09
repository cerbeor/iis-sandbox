import {computed, inject, Injectable} from '@angular/core';
import {BreadcrumbItem, NavItem, NavSection, ShellContext} from '@cerbeor/sandbox-ui/layout';
import {AuthService} from '../../core/services/auth.service';
import {TenantContextService} from '../../core/services/tenant-context.service';

/** A tenant page, linked under /t/:tenantName. */
type TenantPage = Omit<NavItem, 'link'> & {path: string};

const TENANT_SECTIONS: {title: string; pages: TenantPage[]; placement?: NavSection['placement']}[] = [
  {
    title: 'Tenant',
    pages: [
      {label: 'Patients', icon: 'pi pi-users', path: 'patients'},
      {label: 'Organizations', icon: 'pi pi-building', path: 'organizations'},
      {label: 'Messages', icon: 'pi pi-envelope', path: 'messages'},
    ],
  },
  {
    title: 'Entry Points',
    pages: [
      {label: 'Hl7v2 Messaging', icon: 'pi pi-send', path: 'pop'},
      {label: 'FHIR Messaging', icon: 'pi pi-send', path: 'fhir-messaging'},
      {label: 'CDC WSDL', icon: 'pi pi-code', path: 'wsdl'},
      {label: 'FHIR Rest', icon: 'pi pi-code', path: 'fhir-rest-test-client'},
    ],
  },
  {
    title: 'Features',
    pages: [
      {label: 'V2 to FHIR', icon: 'pi pi-arrows-h', path: 'v2-to-fhir'},
      {label: 'Smart Health Link', icon: 'pi pi-link', path: 'sh-link'},
      {label: 'CLVR Test client', icon: 'pi pi-link', path: 'clvr'},
      {label: 'Vac Dedup', icon: 'pi pi-clone', path: 'legacy/vac-dedup'},
      {label: 'Subscriptions', icon: 'pi pi-bell', path: 'subscription'},
    ],
  },
  {
    title: 'Legacy Tools',
    // Pinned to the sidebar's bottom, out of the way of the main tenant pages.
    placement: 'bottom',
    pages: [
      {label: 'Query Converter', icon: 'pi pi-sort-alt', path: 'legacy/query-converter'},
      {label: 'COVID Generate', icon: 'pi pi-bolt', path: 'legacy/covid-generate'},
      {label: 'Lab Converter', icon: 'pi pi-wrench', path: 'legacy/lab-converter'},
      {label: 'FITS Inspector', icon: 'pi pi-search', path: 'legacy/fits'},
      {label: 'VXU Download', icon: 'pi pi-download', path: 'legacy/vxu-download'},
      {label: 'COVID Export', icon: 'pi pi-file-export', path: 'legacy/covid-export'},
    ],
  },
];

/** The shell's navigation and breadcrumb for IIS, under /t/:tenantName once a tenant is chosen. */
@Injectable()
export class IisShellContext implements ShellContext {
  private readonly tenantContext = inject(TenantContextService);
  private readonly auth = inject(AuthService);

  readonly navSections = computed<NavSection[]>(() => {
    const tenant = this.tenantContext.tenantName();
    const prefix = tenant ? `/t/${tenant}` : '';

    const sections: NavSection[] = [
      {
        title: 'Overview',
        // Pinned at the top, without a title, as in EHR.
        placement: 'top',
        items: [
          {label: 'Home', icon: 'pi pi-home', link: `${prefix}/dashboard`},
          {label: 'All Tenants', icon: 'pi pi-building', link: `${prefix}/tenants`},
        ],
      },
    ];
    if (tenant) {
      for (const section of TENANT_SECTIONS) {
        sections.push({
          // The first tenant section names the tenant, as the sidebar did;
          // its id keeps the group's open/closed state across tenants.
          title: section.title === 'Tenant' ? `Tenant: ${tenant}` : section.title,
          id: section.title,
          placement: section.placement,
          items: section.pages.map(({path, ...page}) => ({...page, link: `${prefix}/${path}`})),
        });
      }
    }
    sections.push({
      title: 'Account',
      placement: 'bottom',
      items: [
        {label: 'My Account', icon: 'pi pi-user', link: '/account'},
        ...(this.auth.isAdmin() ? [{label: 'User Administration', icon: 'pi pi-users', link: '/admin/users'}] : []),
      ],
    });
    return sections;
  });

  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const tenant = this.tenantContext.tenantName();
    return tenant ? [{label: tenant, icon: 'pi pi-building', link: `/t/${tenant}/dashboard`, current: true}] : [];
  });
}
