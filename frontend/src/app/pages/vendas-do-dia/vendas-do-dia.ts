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
  /** Avisos do botão Cancelar (não escondem a lista, ao contrário do erro de carregamento) */
  protected readonly sucesso = signal<string | null>(null);
  protected readonly erroAcao = signal<string | null>(null);
  /** id da venda que está sendo cancelada (para desabilitar os botões enquanto isso) */
  protected readonly cancelando = signal<number | null>(null);

  /** Só as vendas que valem (as canceladas aparecem riscadas, mas não somam) */
  protected readonly finalizadas = computed(() => this.vendas().filter((v) => v.status === 'finalizada'));

  /** Dia escolhido no filtro ('2026-11-03'). Vazio = vendas do caixa aberto. */
  protected readonly data = signal('');
  /** Não deixa escolher um dia no futuro */
  protected readonly hoje = paraTexto(new Date());

  /**
   * Soma das vendas por forma de pagamento (Dinheiro, Pix...).
   * Ajuda na conferência do fechamento: só o dinheiro fica na gaveta.
   */
  protected readonly porFormaPagamento = computed(() => {
    const somas = new Map<string, { nome: string; valor: number; foraDoCaixa: boolean }>();
    for (const venda of this.finalizadas()) {
      const nome = venda.forma_pagamento_display;
      const atual = somas.get(nome) ?? { nome, valor: 0, foraDoCaixa: venda.forma_pagamento === 'prazo' };
      atual.valor += Number(venda.valor_total);
      somas.set(nome, atual);
    }
    return [...somas.values()];
  });

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.erroAcao.set(null);
    this.sucesso.set(null);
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

  /** Desfaz a venda: o estoque volta e ela deixa de contar no caixa */
  cancelar(venda: Venda): void {
    if (this.cancelando() !== null) return;
    const valor = Number(venda.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    if (!confirm(`Cancelar a venda nº ${venda.id} (${valor})? O estoque será devolvido.`)) return;

    this.erroAcao.set(null);
    this.sucesso.set(null);
    this.cancelando.set(venda.id);
    this.pdv.cancelarVenda(venda.id).subscribe({
      next: (cancelada) => {
        // Troca a venda na lista e tira o valor do total
        this.vendas.update((vendas) => vendas.map((v) => (v.id === cancelada.id ? cancelada : v)));
        this.total.update((total) => total - Number(cancelada.valor_total));
        this.sucesso.set(`Venda nº ${cancelada.id} cancelada. O estoque foi devolvido.`);
        this.cancelando.set(null);
      },
      error: (erro) => {
        this.erroAcao.set(mensagemDeErro(erro));
        this.cancelando.set(null);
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
