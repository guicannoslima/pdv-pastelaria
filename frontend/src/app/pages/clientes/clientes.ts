import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Cliente } from '../../models';
import { Clientes as ClientesApi } from '../../services/clientes';
import { mensagemDeErro, resumoItens } from '../../services/pdv';

/**
 * Tela de PESQUISA de clientes: lista à esquerda, dados do cliente escolhido à direita.
 * O cadastro e a alteração ficam em outra tela (ClienteForm).
 */
@Component({
  selector: 'app-clientes',
  imports: [FormsModule, RouterLink, DatePipe, CurrencyPipe],
  templateUrl: './clientes.html',
  styleUrl: './clientes.css',
})
export class Clientes {
  private api = inject(ClientesApi);
  private router = inject(Router);

  /**
   * Vem do endereço: /clientes?id=5 → id = "5".
   * Quem preenche é o roteador (withComponentInputBinding, em app.config.ts).
   */
  readonly id = input<string>();

  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly erro = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  /** Cliente escolhido: o que tiver o id que está no endereço */
  protected readonly selecionado = computed(() => this.clientes().find((c) => c.id === Number(this.id())) ?? null);

  /** O que já vendemos para o cliente do endereço. Recarrega sozinho quando o ?id= muda. */
  protected readonly compras = this.api.compras(() => Number(this.id()) || undefined);

  protected readonly resumoItens = resumoItens;

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.api.listar(this.busca().trim()).subscribe({
      next: (clientes) => {
        this.clientes.set(clientes);
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  excluir(cliente: Cliente): void {
    // As vendas do cliente são excluídas junto: avisamos quantas são antes de confirmar
    const qtdVendas = this.compras.value()?.vendas.length ?? 0;
    const aviso = qtdVendas ? `\n\n${qtdVendas} venda(s) no nome dele também serão excluídas.` : '';
    if (!confirm(`Excluir o cliente ${cliente.nome}?${aviso}\n\nEssa ação não pode ser desfeita.`)) return;

    this.api.excluir(cliente.id).subscribe({
      next: () => {
        this.aviso.set(`Cliente ${cliente.nome} excluído.`);
        this.router.navigate(['/clientes']); // tira o ?id= do endereço
        this.carregar();
      },
      error: (erro) => this.erro.set(mensagemDeErro(erro)),
    });
  }
}
