import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { CaixaSessao, ResumoCaixa } from '../../models';

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Conferência do caixa:
 *  1. a conta da gaveta: abertura + vendas em dinheiro + reforços − sangrias
 *  2. caixa aberto: o que entrou em Pix, débito e crédito e o total do caixa;
 *     caixa fechado: esperado x informado x diferença em cada forma de pagamento
 *
 * Usada na aba Caixa, no detalhe de cada caixa do histórico e no fechamento.
 */
@Component({
  selector: 'app-conferencia-caixa',
  imports: [CurrencyPipe],
  templateUrl: './conferencia-caixa.html',
  styleUrl: './conferencia-caixa.css',
})
export class ConferenciaCaixa {
  readonly sessao = input.required<CaixaSessao>();
  readonly resumo = input.required<ResumoCaixa>();

  /** Diferença total (positivo = sobrou, negativo = faltou), ou null se o caixa está aberto */
  protected readonly diferenca = computed(() => {
    const d = this.resumo().diferenca;
    return d === null ? null : Number(d);
  });

  /** Total vendido à prazo neste caixa (fica fora da conta) */
  protected readonly aPrazo = computed(() => Number(this.resumo().vendas_a_prazo ?? 0));

  /** Pix, débito e crédito (o dinheiro já aparece na conta da gaveta) */
  protected readonly outrasFormas = computed(() =>
    this.resumo().conferencia.filter((linha) => linha.forma !== 'dinheiro'),
  );

  /** "+ R$ 1,00", "− R$ 2,00", "R$ 0,00" ou "—" (não informado) */
  protected textoDiferenca(valor: string | null): string {
    if (valor === null) return '—';
    const numero = Number(valor);
    if (numero === 0) return MOEDA.format(0);
    return `${numero > 0 ? '+' : '−'} ${MOEDA.format(Math.abs(numero))}`;
  }

  /** Cor da diferença: 'sobra', 'falta' ou '' (certo / não informado) */
  protected classe(valor: string | null): string {
    if (valor === null) return '';
    const numero = Number(valor);
    return numero > 0 ? 'texto-sobra' : numero < 0 ? 'texto-falta' : 'texto-certo';
  }
}
