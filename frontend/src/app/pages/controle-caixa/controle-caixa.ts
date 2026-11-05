import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AbasCaixa } from '../../components/abas-caixa/abas-caixa';
import { ConferenciaCaixa } from '../../components/conferencia-caixa/conferencia-caixa';
import { CaixaComResumo, CaixaSessao, MovimentoCaixa, TipoMovimento } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

/**
 * Aba "Caixa" → "Caixa atual": situação do caixa aberto, conferência do
 * dinheiro da gaveta, sangria, reforço (com desfazer) e o botão de fechar.
 */
@Component({
  selector: 'app-controle-caixa',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, AbasCaixa, ConferenciaCaixa],
  templateUrl: './controle-caixa.html',
  styleUrl: './controle-caixa.css',
})
export class ControleCaixa {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly sucesso = signal<string | null>(null);
  /** Caixa aberto, já com o resumo (vendas, sangrias, reforços, esperado) */
  protected readonly sessao = signal<CaixaComResumo | null>(null);
  protected readonly ultimoFechado = signal<CaixaSessao | null>(null);

  // ----- Sangria e reforço -----
  protected readonly movimentos = signal<MovimentoCaixa[]>([]);
  protected readonly tipo = signal<TipoMovimento>('sangria');
  protected readonly valor = signal<number | null>(null);
  protected readonly descricao = signal('');
  protected readonly enviando = signal(false);
  /** id do movimento que está sendo desfeito (para desabilitar só aquele botão) */
  protected readonly desfazendo = signal<number | null>(null);

  constructor() {
    this.pdv.situacaoCaixa().subscribe({
      next: (situacao) => {
        this.ultimoFechado.set(situacao.ultimo_fechado);
        if (situacao.sessao_aberta) {
          this.carregarCaixa(situacao.sessao_aberta.id);
        } else {
          this.carregando.set(false);
        }
      },
      error: (erro) => this.mostrarErro(erro),
    });
  }

  /** Busca o caixa com o resumo e os movimentos (também usado depois de cada ação) */
  private carregarCaixa(id: number): void {
    this.pdv.detalheCaixa(id).subscribe({
      next: (detalhe) => {
        this.sessao.set(detalhe.sessao);
        this.movimentos.set(detalhe.movimentos);
        this.carregando.set(false);
      },
      error: (erro) => this.mostrarErro(erro),
    });
  }

  registrar(): void {
    const valor = this.valor();
    const sessao = this.sessao();
    if (valor === null || valor <= 0 || this.enviando() || !sessao) return;

    const tipo = this.tipo();
    this.limparAvisos();
    this.enviando.set(true);
    this.pdv.registrarMovimento(tipo, valor, this.descricao()).subscribe({
      next: () => {
        this.sucesso.set(tipo === 'sangria' ? 'Sangria registrada.' : 'Reforço registrado.');
        this.valor.set(null);
        this.descricao.set('');
        this.enviando.set(false);
        this.carregarCaixa(sessao.id);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.enviando.set(false);
      },
    });
  }

  desfazer(movimento: MovimentoCaixa): void {
    const sessao = this.sessao();
    if (!sessao || this.desfazendo() !== null) return;
    const valor = Number(movimento.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    if (!confirm(`Desfazer ${movimento.tipo_display.toLowerCase()} de ${valor}?`)) return;

    this.limparAvisos();
    this.desfazendo.set(movimento.id);
    this.pdv.desfazerMovimento(movimento.id).subscribe({
      next: () => {
        this.sucesso.set(`${movimento.tipo_display} desfeito(a).`);
        this.desfazendo.set(null);
        this.carregarCaixa(sessao.id);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.desfazendo.set(null);
      },
    });
  }

  private limparAvisos(): void {
    this.erro.set(null);
    this.sucesso.set(null);
  }

  private mostrarErro(erro: unknown): void {
    this.erro.set(mensagemDeErro(erro));
    this.carregando.set(false);
  }
}
