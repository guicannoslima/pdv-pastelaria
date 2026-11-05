import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Cliente, DadosCliente } from '../models';

/** Chamadas à API de clientes (/api/clientes/). */
@Service()
export class Clientes {
  private http = inject(HttpClient);

  listar(busca = ''): Observable<Cliente[]> {
    return this.http.get<Cliente[]>('/api/clientes/', { params: { busca } });
  }

  buscar(id: number): Observable<Cliente> {
    return this.http.get<Cliente>(`/api/clientes/${id}/`);
  }

  cadastrar(dados: DadosCliente): Observable<Cliente> {
    return this.http.post<Cliente>('/api/clientes/', dados);
  }

  alterar(id: number, dados: DadosCliente): Observable<Cliente> {
    return this.http.put<Cliente>(`/api/clientes/${id}/`, dados);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`/api/clientes/${id}/`);
  }
}
