import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { Auth } from '../../services/auth';
import { mensagemDeErro } from '../../services/pdv';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);

  // Valores dos campos do formulário (ligados pelo [(ngModel)] no HTML)
  protected readonly usuario = signal('');
  protected readonly senha = signal('');

  protected readonly entrando = signal(false);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    // Se já estiver logado, não faz sentido ver o login de novo
    if (this.auth.logado()) {
      this.router.navigate(['/caixa']);
    }
  }

  entrar(): void {
    this.erro.set(null);
    this.entrando.set(true);

    // .subscribe() é o que realmente dispara o pedido ao servidor.
    // "next" roda quando dá certo; "error" quando dá errado.
    this.auth.entrar(this.usuario(), this.senha()).subscribe({
      next: () => this.router.navigate(['/caixa']),
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.entrando.set(false);
      },
    });
  }
}
