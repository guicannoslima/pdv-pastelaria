import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { Auth } from '../services/auth';

/**
 * Um interceptor "intercepta" TODOS os pedidos que o Angular faz ao servidor.
 * Este aqui faz duas coisas:
 *  1. Coloca o token do login no cabeçalho de cada pedido.
 *  2. Se o Django responder 401 (não autorizado), desloga e volta para o login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const token = auth.token();

  const pedido = token ? req.clone({ setHeaders: { Authorization: `Token ${token}` } }) : req;

  return next(pedido).pipe(
    catchError((erro: HttpErrorResponse) => {
      if (erro.status === 401 && token) {
        auth.sair();
      }
      return throwError(() => erro);
    }),
  );
};
