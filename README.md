# PDV Pastelaria

Sistema de Ponto de Venda (PDV) para pastelaria, desenvolvido em **Python + Django**. Permite cadastrar produtos e insumos, registrar vendas no caixa, controlar estoque automaticamente e fazer abertura/fechamento de caixa.

## Funcionalidades

- **Caixa (PDV):** busca de produtos por nome, carrinho de compras e finalização da venda com forma de pagamento (dinheiro, Pix, débito ou crédito).
- **Controle de estoque:**
  - Produtos **simples** (ex.: refrigerante) baixam a própria quantidade em estoque.
  - Produtos **compostos** (ex.: pastel) baixam os insumos da receita (massa, recheio etc.).
  - A venda é bloqueada se não houver estoque suficiente.
- **Sessão de caixa:** abertura com valor inicial, sangrias e reforços, e fechamento com cálculo da diferença entre o valor esperado e o informado.
- **Vendas do dia:** listagem das vendas realizadas.
- **Painel administrativo** do Django para cadastro de produtos, insumos, receitas e caixas.

## Estrutura do projeto

```
pdv_pastelaria/
├── core/        # Configurações do projeto Django (settings, urls)
├── estoque/     # Insumos (matéria-prima) e controle de quantidade
├── produtos/    # Produtos e receitas (insumos usados por produto)
├── vendas/      # Caixa, vendas, itens de venda, movimentos de caixa, telas
├── clientes/    # Módulo de clientes (em desenvolvimento)
├── api/         # API REST (Django REST Framework) usada pelo Angular
├── frontend/    # Frontend em Angular
├── manage.py
└── requirements.txt
```

## Requisitos

- Python 3.12 ou superior
- pip
- Node.js (versão LTS) — para o frontend Angular

## Instalação

```bash
# 1. Clone o repositório
git clone <url-do-repositorio>
cd pdv_pastelaria

# 2. Crie e ative um ambiente virtual
python -m venv venv
# Windows
venv\Scripts\activate
# Linux/macOS
source venv/bin/activate

# 3. Instale as dependências
pip install -r requirements.txt

# 4. Crie o banco de dados
python manage.py migrate

# 5. Crie um usuário administrador
python manage.py createsuperuser

# 6. Inicie o servidor
python manage.py runserver
```

Acesse:

- Sistema: http://127.0.0.1:8000/
- Painel administrativo: http://127.0.0.1:8000/admin/

## Frontend (Angular)

Com o Django rodando (`python manage.py runserver`), abra outro terminal:

```bash
cd frontend
npm install      # só na primeira vez
npm start        # inicia o Angular em http://localhost:4200
```

O Angular envia os pedidos que começam com `/api` para o Django (porta 8000),
conforme configurado em `frontend/proxy.conf.json`.

## API

Todas as rotas exigem login, exceto `/api/login/`. O token recebido no login deve
ser enviado no cabeçalho `Authorization: Token <chave>`.

| Método | Rota                  | Descrição                                        |
|--------|-----------------------|--------------------------------------------------|
| POST   | `/api/login/`         | Recebe `username` e `password`, devolve o token  |
| GET    | `/api/produtos/`      | Lista produtos ativos (`?busca=` filtra)         |
| GET    | `/api/caixa/`         | Caixa aberto e último caixa fechado              |
| POST   | `/api/caixa/abrir/`   | Abre o caixa (`valor_abertura`)                  |
| POST   | `/api/caixa/fechar/`  | Fecha o caixa (`valor_informado`)                |
| POST   | `/api/vendas/`        | Registra uma venda (`forma_pagamento`, `itens`)  |
| GET    | `/api/vendas/do-dia/` | Vendas do caixa aberto e o total                 |

Para rodar os testes da API: `python manage.py test api`

## Como usar

1. No **admin**, cadastre os **insumos** (estoque) e os **produtos**. Para produtos compostos, adicione os itens da receita.
2. Na tela inicial, **abra o caixa** informando o valor de abertura.
3. No **caixa**, adicione os produtos ao carrinho e finalize a venda escolhendo a forma de pagamento.
4. Ao fim do dia, consulte as **vendas do dia** e faça o **fechamento do caixa**.

## Rotas principais

| Rota               | Descrição                         |
|--------------------|-----------------------------------|
| `/`                | Página inicial / status do caixa  |
| `/caixa/`          | Tela de venda (PDV)               |
| `/produtos/`       | Lista de produtos                 |
| `/abrir_caixa/`    | Abertura de caixa                 |
| `/fechar_caixa/`   | Fechamento de caixa               |
| `/vendas_do_dia/`  | Vendas realizadas no dia          |
| `/admin/`          | Painel administrativo do Django   |

## Tecnologias

- [Python](https://www.python.org/)
- [Django 6.1](https://www.djangoproject.com/)
- SQLite (banco de dados padrão)
- [Django REST Framework](https://www.django-rest-framework.org/)
- [Angular 22](https://angular.dev/)
- HTML, CSS e JavaScript/TypeScript

## Observação

As configurações atuais (`DEBUG = True` e `SECRET_KEY` fixa em `core/settings.py`) são apenas para desenvolvimento. Antes de colocar em produção, mova a `SECRET_KEY` para uma variável de ambiente e desative o `DEBUG`.

## Autor

Guilherme Cannos de Lima
