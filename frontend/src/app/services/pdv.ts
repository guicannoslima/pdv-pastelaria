import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  CaixaSessao, FormaPagamento, ItemCarrinho, Produto, ResultadoFechamento, SituacaoCaixa, Venda, VendasDoDia,
} from '../models';

/**
 * Todas as chamadas à API do PDV ficam aqui.
 * As telas não falam com o Django diretamente: elas pedem para este serviço.
 */
@Service()
export class Pdv {
  private http = inject(HttpClient);

  buscarProdutos(busca: string): Observable<Produto[]> {
    return this.http.get<Produto[]>('/api/produtos/', { params: { busca } });
  }

  situacaoCaixa(): Observable<SituacaoCaixa> {
    return this.http.get<SituacaoCaixa>('/api/caixa/');
  }

  abrirCaixa(valorAbertura: number): Observable<CaixaSessao> {
    return this.http.post<CaixaSessao>('/api/caixa/abrir/', { valor_abertura: valorAbertura });
  }

  fecharCaixa(valorInformado: number): Observable<ResultadoFechamento> {
    return this.http.post<ResultadoFechamento>('/api/caixa/fechar/', { valor_informado: valorInformado });
  }

  vendasDoDia(): Observable<VendasDoDia> {
    return this.http.get<VendasDoDia>('/api/vendas/do-dia/');
  }

  finalizarVenda(formaPagamento: FormaPagamento, itens: ItemCarrinho[]): Observable<Venda> {
    return this.http.post<Venda>('/api/vendas/', {
      forma_pagamento: formaPagamento,
      // Mandamos só o id e a quantidade; o preço o Django pega do banco.
      itens: itens.map((item) => ({ produto_id: item.produto.id, quantidade: item.quantidade })),
    });
  }
}

/** Extrai a mensagem de erro que o Django mandou ({ "erro": "..." }) ou uma mensagem padrão. */
export function mensagemDeErro(erro: any): string {
  return erro?.error?.erro ?? 'Não foi possível falar com o servidor. Tente novamente.';
}
