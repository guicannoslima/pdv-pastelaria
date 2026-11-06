import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AbasCaixa } from '../../components/abas-caixa/abas-caixa';
import { CaixaComResumo } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

/** Aba "Caixa" → "Histórico de caixas": todos os caixas, do mais novo para o mais antigo. */
@Component({
  selector: 'app-historico-caixas',
  imports: [CurrencyPipe, DatePipe, RouterLink, AbasCaixa],
  templateUrl: './historico-caixas.html',
  styleUrl: './historico-caixas.css',
})
export class HistoricoCaixas {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly caixas = signal<CaixaComResumo[]>([]);

  /** Totais dos caixas já fechados: quantos ficaram sem diferença, quanto sobrou e quanto faltou no total */
  protected readonly totais = computed(() => {
    let certos = 0, sobras = 0, faltas = 0, fechados = 0;
    for (const caixa of this.caixas()) {
      if (caixa.resumo.diferenca === null) continue;
      fechados++;
      const d = Number(caixa.resumo.diferenca);
      if (d > 0) sobras += d;
      else if (d < 0) faltas += -d;
      else certos++;
    }
    return { fechados, certos, sobras, faltas };
  });

  constructor() {
    this.pdv.listarCaixas().subscribe({
      next: (caixas) => {
        this.caixas.set(caixas);
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  /** Para a cor da diferença: 'sobra', 'falta', 'certo' ou '' (caixa aberto) */
  protected classeDiferenca(caixa: CaixaComResumo): string {
    if (caixa.resumo.diferenca === null) return '';
    const d = Number(caixa.resumo.diferenca);
    return d > 0 ? 'sobra' : d < 0 ? 'falta' : 'certo';
  }

  /** Total esperado do caixa; nos caixas antigos (conferidos só pelo dinheiro), só a gaveta */
  protected esperado(caixa: CaixaComResumo): string {
    const r = caixa.resumo;
    return caixa.status === 'fechado' && !r.conferencia_completa ? r.dinheiro_esperado : r.total_esperado;
  }

  protected numero(texto: string | null): number {
    return Number(texto ?? 0);
  }
}
