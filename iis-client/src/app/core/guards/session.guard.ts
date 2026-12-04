import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {catchError, map, of} from 'rxjs';
import {AuthService} from '../services/auth.service';

/**
 * Asks the API about the session again on every navigation, since the
 * session is otherwise checked only once, when the app loads.
 *
 * When the server no longer knows the user, the navigation goes to the login
 * page instead, with `redirectTo` set to where the user was going. Pages that
 * call no API would not notice otherwise: the REST API's 401 is what reports
 * an ended session everywhere else.
 *
 * A failed check (server error, server unreachable) lets the navigation
 * through: the global error interceptor already shows it as a toast.
 */
export const sessionGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.probeSession().pipe(
    map((signedIn) => signedIn || router.createUrlTree(['/login'], {queryParams: {redirectTo: state.url}})),
    catchError(() => of(true)),
  );
};
