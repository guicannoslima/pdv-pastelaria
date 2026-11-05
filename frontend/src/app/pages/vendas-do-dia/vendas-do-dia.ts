import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Venda } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

@Component({
  selector: 'app-vendas-do-dia',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './vendas-do-dia.html',
  styleUrl: './vendas-do-dia.css',
})
export class VendasDoDia {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly vendas = signal<Venda[]>([]);
  protected readonly total = signal(0);
  protected readonly erro = signal<string | null>(null);

  /**
   * Soma das vendas por forma de pagamento (Dinheiro, Pix...).
   * Ajuda na conferência do fechamento: só o dinheiro fica na gaveta.
   */
  protected readonly porFormaPagamento = computed(() => {
    const somas = new Map<string, number>();
    for (const venda of this.vendas()) {
      const nome = venda.forma_pagamento_display;
      somas.set(nome, (somas.get(nome) ?? 0) + Number(venda.valor_total));
    }
    return [...somas].map(([nome, valor]) => ({ nome, valor }));
  });

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.pdv.vendasDoDia().subscribe({
      next: (resposta) => {
        this.vendas.set(resposta.vendas);
        this.total.set(Number(resposta.total));
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  /** Transforma os itens em um texto curto, ex.: "2x Pastel de carne, 1x Coca-cola" */
  resumoItens(venda: Venda): string {
    return venda.itens.map((item) => `${Number(item.quantidade)}x ${item.produto_nome}`).join(', ');
  }
}
