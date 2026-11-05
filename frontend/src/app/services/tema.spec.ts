import { TestBed } from '@angular/core/testing';

import { Tema } from './tema';

describe('Tema', () => {
  beforeEach(() => {
    localStorage.removeItem('pdv_tema');
    document.documentElement.dataset['tema'] = 'escuro';
  });

  afterEach(() => localStorage.removeItem('pdv_tema'));

  it('começa no escuro e alterna entre claro e escuro, lembrando a escolha', () => {
    const tema = TestBed.inject(Tema);
    expect(tema.atual()).toBe('escuro');

    tema.alternar();
    expect(tema.atual()).toBe('claro');
    expect(document.documentElement.dataset['tema']).toBeUndefined();
    expect(localStorage.getItem('pdv_tema')).toBe('claro');

    tema.alternar();
    expect(tema.atual()).toBe('escuro');
    expect(document.documentElement.dataset['tema']).toBe('escuro');
    expect(localStorage.getItem('pdv_tema')).toBe('escuro');
  });

  it('abre no claro se essa foi a última escolha', () => {
    localStorage.setItem('pdv_tema', 'claro');
    expect(TestBed.inject(Tema).atual()).toBe('claro');
  });
});
