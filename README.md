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
├── clientes/    # Cadastro de clientes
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

# 6. Inicie o sistema (Windows)
iniciar.bat
```

O `iniciar.bat` faz tudo com um único comando (ou um duplo clique):

1. gera a versão pronta do frontend Angular (`npm run build`), instalando as
   bibliotecas na primeira vez;
2. aplica as migrações do banco, se houver;
3. liga o Django e abre o navegador em http://127.0.0.1:8000/.

O próprio Django entrega tudo:

| Endereço          | O que é                                              |
|-------------------|------------------------------------------------------|
| `/`               | Sistema em Angular (caixa, vendas do dia, fechamento) |
| `/api/`           | API REST usada pelo Angular                          |
| `/admin/`         | Painel administrativo do Django                      |
| `/antigo/`        | Telas antigas feitas com templates (serão removidas) |

Em Linux/macOS, rode os mesmos passos manualmente:

```bash
cd frontend && npm install && npm run build && cd ..
python manage.py runserver
```

## Desenvolvimento do frontend

Para mexer no Angular e ver as mudanças na hora (sem gerar a versão pronta a
cada alteração), use dois terminais:

```bash
python manage.py runserver          # terminal 1: Django (API) na porta 8000
cd frontend && npm start            # terminal 2: Angular em http://localhost:4200
```

O Angular envia os pedidos que começam com `/api` para o Django,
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
| POST   | `/api/caixa/fechar/`  | Fecha o caixa conferindo cada forma: `valor_informado` (dinheiro na gaveta), `valor_pix`, `valor_debito`, `valor_credito` |
| GET    | `/api/caixa/movimentos/` | Sangrias/reforços do caixa aberto e o dinheiro esperado na gaveta |
| POST   | `/api/caixa/movimentos/` | Registra sangria ou reforço (`tipo`, `valor`, `descricao`) |
| POST   | `/api/caixa/movimentos/<id>/desfazer/` | Desfaz uma sangria/reforço (só no caixa aberto) |
| GET    | `/api/caixas/`        | Todos os caixas com esperado, contado e diferença |
| GET    | `/api/caixas/<id>/`   | Um caixa: resumo, sangrias/reforços e vendas     |
| POST   | `/api/vendas/<id>/cancelar/` | Cancela uma venda do caixa aberto e devolve o estoque |
| GET    | `/api/vendas/do-dia/?data=AAAA-MM-DD` | Vendas de um dia qualquer (de qualquer caixa) |
| POST   | `/api/vendas/`        | Registra uma venda (`forma_pagamento`, `itens`, `cliente_id`). `prazo` = venda à prazo: exige cliente e não entra no caixa do dia |
| GET    | `/api/vendas/do-dia/` | Vendas do caixa aberto e o total                 |

## Dados fictícios para testar

Para encher o banco com dados de teste (pastéis, bebidas, insumos, 12 clientes e
alguns dias de vendas, com um caixa aberto hoje):

```bash
python manage.py dados_teste
```

- **Apaga** clientes, produtos, insumos, receitas, caixas e vendas antes de criar os novos.
- **Não mexe** nos usuários (login e senha).
- Pode ser rodado de novo sempre que quiser "zerar" os testes.
  Use `--sim` para não pedir confirmação.

## Testes

```bash
python manage.py test               # Django (API e entrega do frontend)
cd frontend && npm test             # Angular
```

## Como usar

1. No **admin**, cadastre os **insumos** (estoque) e os **produtos**. Para produtos compostos, adicione os itens da receita.
2. Entre no sistema com seu usuário e **abra o caixa** informando o valor de abertura.
3. Em **Nova venda**, busque pelo nome ou código de barras, adicione os produtos ao carrinho e finalize a venda escolhendo a forma de pagamento.
4. Ao fim do dia, consulte as **vendas do dia** e faça o **fechamento do caixa**.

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
