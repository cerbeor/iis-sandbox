import {inject} from '@angular/core';
import {CanActivateFn} from '@angular/router';
import {catchError, map, of} from 'rxjs';
import {AuthService} from '../services/auth.service';

/**
 * Asks the API about the session again on every navigation, since the
 * session is otherwise checked only once, when the app loads.
 *
 * For now it only surfaces the API's errors: the global error interceptor
 * shows any failed request as a toast. Navigation always goes ahead, and the
 * guard neither redirects nor changes the signed-in state.
 */
export const sessionGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.probeSession().pipe(
    map(() => true),
    catchError(() => of(true)),
  );
};
