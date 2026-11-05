import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Auth } from '../services/auth';

/**
 * Um guard é um "porteiro" de rota: decide se a tela pode ser aberta.
 * Se não houver ninguém logado, manda para a tela de login.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.logado() ? true : router.createUrlTree(['/login']);
};
