import { Service, signal } from '@angular/core';

export type NomeTema = 'escuro' | 'claro';

// Chave usada para lembrar o tema escolhido no navegador (localStorage).
// O mesmo nome é lido pelo scriptzinho do index.html, antes do Angular carregar.
const CHAVE_TEMA = 'pdv_tema';

/**
 * Tema da tela: escuro (padrão) ou claro.
 * As cores dos dois ficam no styles.css; aqui só ligamos/desligamos o
 * atributo data-tema="escuro" no <html> e lembramos a escolha.
 */
@Service()
export class Tema {
  readonly atual = signal<NomeTema>(lerTema());

  alternar(): void {
    this.aplicar(this.atual() === 'escuro' ? 'claro' : 'escuro');
  }

  aplicar(tema: NomeTema): void {
    this.atual.set(tema);
    if (tema === 'escuro') {
      document.documentElement.dataset['tema'] = 'escuro';
    } else {
      delete document.documentElement.dataset['tema'];
    }
    try {
      localStorage.setItem(CHAVE_TEMA, tema);
    } catch {
      // Sem localStorage (ex.: navegação anônima bloqueada): troca só até fechar a página
    }
  }
}

/** Tema guardado; se não houver nenhum, o padrão é o escuro. */
function lerTema(): NomeTema {
  try {
    return localStorage.getItem(CHAVE_TEMA) === 'claro' ? 'claro' : 'escuro';
  } catch {
    return 'escuro';
  }
}
