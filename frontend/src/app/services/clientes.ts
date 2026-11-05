import { HttpClient, httpResource } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Cliente, ComprasDoCliente, DadosCliente } from '../models';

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

  /**
   * Compras de um cliente, como um "recurso" que se atualiza sozinho:
   * sempre que o id mudar, o httpResource busca de novo na API.
   * Se o id for undefined (nenhum cliente escolhido), não busca nada.
   *
   * Precisa ser chamado na criação da tela (em um campo da classe).
   */
  compras(id: () => number | undefined) {
    return httpResource<ComprasDoCliente>(() => {
      const atual = id();
      return atual ? `/api/clientes/${atual}/vendas/` : undefined;
    });
  }
}
