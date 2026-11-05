from django.shortcuts import render, redirect
from produtos.models import Produto
from vendas.models import Venda, ItemVenda, CaixaSessao
from django.contrib import messages
from decimal import Decimal

def lista_produtos(request):
    produtos = Produto.objects.all()
    return render(request, 'vendas/lista_produtos.html', {'produtos': produtos})

def caixa_view(request):
    carrinho = request.session.get('carrinho', [])
    return render(request, 'vendas/caixa.html', {'carrinho': carrinho})

def adicionar_item(request):
    nome_digitado = request.POST.get('nome_produto')
    quantidade = int(request.POST.get('quantidade', 1))

    produtos_encontrados = Produto.objects.filter(nome__icontains=nome_digitado)

    if not produtos_encontrados:
        return redirect('caixa')
    
    carrinho = request.session.get('carrinho', [])
    produto = produtos_encontrados.first()
    item = {'produto_id': produto.id, 'nome': produto.nome, 'quantidade': quantidade, 'preco_unitario': float(produto.preco_venda)}
    carrinho.append(item)
    request.session['carrinho'] = carrinho
    request.session.modified = True

    return redirect('caixa')

def finalizar_venda_view(request):
    carrinho = request.session.get('carrinho', [])

    try:
        sessao = CaixaSessao.objects.get(status='aberto')
    except CaixaSessao.DoesNotExist:
        return redirect('caixa')
    except CaixaSessao.MultipleObjectsReturned:
        return redirect('caixa')

    forma_pagamento = request.POST.get('forma_pagamento')

    venda = Venda.objects.create(caixa_sessao=sessao, forma_pagamento=forma_pagamento)

    for item in carrinho:
        produto = Produto.objects.get(id=item['produto_id'])
        ItemVenda.objects.create(
            venda=venda,
            produto=produto,
            quantidade=item['quantidade'],
            preco_unitario=item['preco_unitario'],
            subtotal=0
        )
    
    try:
        venda.finalizar_venda()
    except ValueError as erro:
        messages.error(request, str(erro))
        return redirect('caixa')

    request.session['carrinho'] = []
    request.session.modified = True
    return redirect('caixa')

def limpar_carrinho(request):
    request.session['carrinho'] = []
    request.session.modified = True
    return redirect('caixa')

def home_view(request):
    try:
        sessao_aberta = CaixaSessao.objects.get(status='aberto')
    except CaixaSessao.DoesNotExist:
        sessao_aberta = None
    except CaixaSessao.MultipleObjectsReturned:
        sessao_aberta = None    

    ultimo_fechado = CaixaSessao.objects.filter(status='fechado').order_by('-data_fechamento').first()

    return render(request, 'vendas/home.html', {
        'sessao_aberta': sessao_aberta,
        'ultimo_fechado': ultimo_fechado
    })

def abrir_caixa(request):
    valor_abertura = request.POST.get('valor_abertura')

    sessao = CaixaSessao.objects.create(usuario=request.user, valor_abertura=Decimal(valor_abertura))

    return redirect('home')

def fechar_caixa_view(request):
    try:
        sessao = CaixaSessao.objects.get(status='aberto')
    except CaixaSessao.DoesNotExist:
        return redirect('home')
    except CaixaSessao.MultipleObjectsReturned:
        return redirect('home')

    if request.method == 'POST':
        valor_informado = Decimal(request.POST.get('valor_informado'))
        diferenca = sessao.fechar_caixa(valor_informado)
        return render(request, 'vendas/fechar_caixa.html', {'sessao': sessao, 'diferenca': diferenca, 'fechado': True})
        
    return render(request, 'vendas/fechar_caixa.html', {'sessao': sessao})

def vendas_do_dia_view(request):
    try:
        sessao = CaixaSessao.objects.get(status='aberto')
    except CaixaSessao.DoesNotExist:
        return redirect('home')
    except CaixaSessao.MultipleObjectsReturned:
        return redirect('home')

    vendas = sessao.vendas.filter(status='finalizada')

    total = 0
    for venda in vendas:
        total += venda.valor_total

    return render(request, 'vendas/vendas_do_dia.html', {'sessao': sessao, 'vendas': vendas, 'total': total})