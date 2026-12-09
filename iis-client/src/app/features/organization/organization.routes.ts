import {Routes} from '@angular/router';
import {OrganizationListComponent} from './components/organization-list/organization-list.component';
import {OrganizationDetailComponent} from './components/organization-detail/organization-detail.component';

export const ORGANIZATION_ROUTES: Routes = [
  {path: '', component: OrganizationListComponent},
  {path: ':organizationId', component: OrganizationDetailComponent},
];
