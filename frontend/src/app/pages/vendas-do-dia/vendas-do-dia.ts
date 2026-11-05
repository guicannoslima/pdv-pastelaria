import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Venda } from '../../models';
import { Pdv, mensagemDeErro, resumoItens } from '../../services/pdv';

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

  /** Dia escolhido no filtro ('2026-11-03'). Vazio = vendas do caixa aberto. */
  protected readonly data = signal('');
  /** Não deixa escolher um dia no futuro */
  protected readonly hoje = paraTexto(new Date());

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
    this.pdv.vendasDoDia(this.data() || undefined).subscribe({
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

  /** Troca o dia do filtro e busca as vendas de novo. '' volta para o caixa aberto. */
  escolherDia(data: string): void {
    if (data > this.hoje) return;
    this.data.set(data);
    this.carregar();
  }

  /** Anda dias para trás (-1) ou para frente (+1). Sem dia escolhido, parte de hoje. */
  andarDias(quantos: number): void {
    const [ano, mes, dia] = (this.data() || this.hoje).split('-').map(Number);
    this.escolherDia(paraTexto(new Date(ano, mes - 1, dia + quantos)));
  }

  /** Texto curto dos itens (a função fica em services/pdv.ts, para outras telas usarem também) */
  protected readonly resumoItens = resumoItens;
}

/** Data do computador no formato que o campo de data e a API usam: '2026-11-05' */
function paraTexto(data: Date): string {
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}
