import { HttpClient } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

interface RespostaLogin {
  token: string;
  usuario: string;
}

// Chaves usadas para guardar o login no navegador (localStorage),
// assim o operador continua logado mesmo se recarregar a página.
const CHAVE_TOKEN = 'pdv_token';
const CHAVE_USUARIO = 'pdv_usuario';

/**
 * Cuida do login: entrar, sair e lembrar quem está logado.
 */
@Service()
export class Auth {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly _token = signal<string | null>(ler(CHAVE_TOKEN));
  readonly usuario = signal<string | null>(ler(CHAVE_USUARIO));

  /** true quando há alguém logado. Recalcula sozinho quando o token muda. */
  readonly logado = computed(() => this._token() !== null);

  token(): string | null {
    return this._token();
  }

  entrar(username: string, password: string): Observable<RespostaLogin> {
    return this.http.post<RespostaLogin>('/api/login/', { username, password }).pipe(
      tap((resposta) => {
        gravar(CHAVE_TOKEN, resposta.token);
        gravar(CHAVE_USUARIO, resposta.usuario);
        this._token.set(resposta.token);
        this.usuario.set(resposta.usuario);
      }),
    );
  }

  sair(): void {
    gravar(CHAVE_TOKEN, null);
    gravar(CHAVE_USUARIO, null);
    this._token.set(null);
    this.usuario.set(null);
    this.router.navigate(['/login']);
  }
}

// O localStorage pode falhar (ex.: navegação anônima bloqueada), por isso o try/catch.
function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    // sem localStorage o login vale só enquanto a página estiver aberta
  }
}
