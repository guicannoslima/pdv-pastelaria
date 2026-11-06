import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  CaixaComResumo, CaixaSessao, DetalheCaixa, FormaPagamento, ItemCarrinho, MovimentosDoCaixa, Produto,
  ResultadoFechamento, SituacaoCaixa, TipoMovimento, ValoresFechamento, Venda, VendasDoDia,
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

  /** Sangrias e reforços do caixa aberto, com o dinheiro esperado na gaveta */
  movimentosCaixa(): Observable<MovimentosDoCaixa> {
    return this.http.get<MovimentosDoCaixa>('/api/caixa/movimentos/');
  }

  /** Registra uma sangria ou um reforço; a resposta já vem com a lista atualizada */
  registrarMovimento(tipo: TipoMovimento, valor: number, descricao: string): Observable<MovimentosDoCaixa> {
    return this.http.post<MovimentosDoCaixa>('/api/caixa/movimentos/', { tipo, valor, descricao });
  }

  /** Desfaz uma sangria ou um reforço do caixa aberto */
  desfazerMovimento(id: number): Observable<MovimentosDoCaixa> {
    return this.http.post<MovimentosDoCaixa>(`/api/caixa/movimentos/${id}/desfazer/`, {});
  }

  /** Cancela uma venda do caixa aberto (o estoque volta) */
  cancelarVenda(id: number): Observable<Venda> {
    return this.http.post<Venda>(`/api/vendas/${id}/cancelar/`, {});
  }

  /** Todos os caixas, do mais novo para o mais antigo, com esperado x contado */
  listarCaixas(): Observable<CaixaComResumo[]> {
    return this.http.get<CaixaComResumo[]>('/api/caixas/');
  }

  detalheCaixa(id: number): Observable<DetalheCaixa> {
    return this.http.get<DetalheCaixa>(`/api/caixas/${id}/`);
  }

  /** Fecha o caixa com os valores conferidos de cada forma de pagamento */
  fecharCaixa(valores: ValoresFechamento): Observable<ResultadoFechamento> {
    return this.http.post<ResultadoFechamento>('/api/caixa/fechar/', {
      valor_informado: valores.dinheiro,
      valor_pix: valores.pix,
      valor_debito: valores.debito,
      valor_credito: valores.credito,
    });
  }

  /**
   * Sem data: vendas do caixa aberto.
   * Com data ('2026-11-03'): todas as vendas daquele dia, mesmo de caixas já fechados.
   */
  vendasDoDia(data?: string): Observable<VendasDoDia> {
    const params: Record<string, string> = data ? { data } : {};
    return this.http.get<VendasDoDia>('/api/vendas/do-dia/', { params });
  }

  /** clienteId é opcional: null = venda sem cliente */
  finalizarVenda(formaPagamento: FormaPagamento, itens: ItemCarrinho[], clienteId: number | null = null): Observable<Venda> {
    return this.http.post<Venda>('/api/vendas/', {
      forma_pagamento: formaPagamento,
      cliente_id: clienteId,
      // Mandamos só o id e a quantidade; o preço o Django pega do banco.
      itens: itens.map((item) => ({ produto_id: item.produto.id, quantidade: item.quantidade })),
    });
  }
}

/** Transforma os itens de uma venda em um texto curto, ex.: "2x Pastel de carne, 1x Coca-cola" */
export function resumoItens(venda: Venda): string {
  return venda.itens.map((item) => `${Number(item.quantidade)}x ${item.produto_nome}`).join(', ');
}

/** Extrai a mensagem de erro que o Django mandou ({ "erro": "..." }) ou uma mensagem padrão. */
export function mensagemDeErro(erro: any): string {
  return erro?.error?.erro ?? 'Não foi possível falar com o servidor. Tente novamente.';
}
