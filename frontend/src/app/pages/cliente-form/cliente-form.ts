import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { DadosCliente } from '../../models';
import { Clientes as ClientesApi } from '../../services/clientes';
import { mensagemDeErro } from '../../services/pdv';

/**
 * Tela de CADASTRO de cliente. Serve para duas rotas:
 *   /clientes/novo         → cadastrar (sem id)
 *   /clientes/5/editar     → alterar o cliente 5
 */
@Component({
  selector: 'app-cliente-form',
  imports: [FormsModule, RouterLink],
  templateUrl: './cliente-form.html',
  styleUrl: './cliente-form.css',
})
export class ClienteForm implements OnInit {
  private api = inject(ClientesApi);
  private router = inject(Router);

  /** O ":id" da rota /clientes/:id/editar (vazio em /clientes/novo) */
  readonly id = input<string>();

  protected readonly formulario = signal<DadosCliente>({ nome: '', telefone: '', endereco: '', observacoes: '' });
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  /**
   * ngOnInit roda logo depois que o Angular preenche os inputs (como o id).
   * No constructor eles ainda não existem; por isso buscamos o cliente aqui.
   */
  ngOnInit(): void {
    const id = this.id();
    if (!id) return;

    this.carregando.set(true);
    this.api.buscar(Number(id)).subscribe({
      next: ({ nome, telefone, endereco, observacoes }) => {
        this.formulario.set({ nome, telefone, endereco, observacoes });
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  /** Atualiza um campo do formulário, ex.: alterarCampo('nome', 'Maria') */
  alterarCampo(campo: keyof DadosCliente, valor: string): void {
    this.formulario.update((dados) => ({ ...dados, [campo]: valor }));
  }

  salvar(): void {
    const dados = this.formulario();
    if (!dados.nome.trim()) {
      this.erro.set('Informe o nome do cliente.');
      return;
    }

    const id = this.id();
    // Com id é alteração (PUT); sem id é cadastro novo (POST)
    const pedido = id ? this.api.alterar(Number(id), dados) : this.api.cadastrar(dados);

    this.erro.set(null);
    this.salvando.set(true);
    pedido.subscribe({
      // Depois de salvar, volta para a pesquisa já mostrando o cliente
      next: (salvo) => this.router.navigate(['/clientes'], { queryParams: { id: salvo.id } }),
      error: (erro) => {
        this.erro.set(erroDoCliente(erro));
        this.salvando.set(false);
      },
    });
  }
}

/**
 * Quando a validação falha, o Django manda os erros por campo,
 * ex.: { "nome": ["Informe o nome do cliente."] }. Pegamos a primeira mensagem.
 */
function erroDoCliente(erro: any): string {
  const campos = erro?.error;
  if (campos && typeof campos === 'object' && !campos.erro) {
    const primeira = Object.values(campos).flat()[0];
    if (typeof primeira === 'string') return primeira;
  }
  return mensagemDeErro(erro);
}
