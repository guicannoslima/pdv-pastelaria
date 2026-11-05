"""
Endpoints da API usada pelo frontend Angular.

As regras de negócio continuam nos modelos (Venda.finalizar_venda e
CaixaSessao.fechar_caixa). Aqui só recebemos o pedido, chamamos essas regras
e devolvemos a resposta em JSON.
"""
from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Q
from django.utils.dateparse import parse_date
from rest_framework import generics, status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from clientes.models import Cliente
from produtos.models import Produto
from vendas.models import CaixaSessao, ItemVenda, Venda

from .serializers import (AbrirCaixaSerializer, CaixaSessaoSerializer, ClienteSerializer, FecharCaixaSerializer,
                          NovaVendaSerializer, ProdutoSerializer, VendaSerializer)


def _sessao_aberta():
    """Retorna a sessão de caixa aberta, ou None se não houver."""
    return CaixaSessao.objects.filter(status='aberto').order_by('-data_abertura').first()


# ---------- Login ----------

@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    """Recebe usuário e senha e devolve um token de acesso."""
    usuario = authenticate(username=request.data.get('username'),
                           password=request.data.get('password'))
    if usuario is None:
        return Response({'erro': 'Usuário ou senha inválidos.'}, status=status.HTTP_400_BAD_REQUEST)

    token, _ = Token.objects.get_or_create(user=usuario)
    return Response({'token': token.key, 'usuario': usuario.username})


# ---------- Produtos ----------

@api_view(['GET'])
def listar_produtos(request):
    """Lista os produtos ativos. Aceita ?busca=texto para filtrar por nome ou código de barras."""
    produtos = Produto.objects.filter(ativo=True).order_by('nome')
    busca = request.query_params.get('busca')
    if busca:
        produtos = produtos.filter(nome__icontains=busca) | produtos.filter(codigo_barras=busca)
    return Response(ProdutoSerializer(produtos, many=True).data)


# ---------- Clientes ----------

class ClientesLista(generics.ListCreateAPIView):
    """
    GET  /api/clientes/          lista os clientes (aceita ?busca= por nome ou telefone)
    POST /api/clientes/          cadastra um cliente novo
    """
    serializer_class = ClienteSerializer

    def get_queryset(self):
        clientes = Cliente.objects.all()
        busca = self.request.query_params.get('busca', '').strip()
        if busca:
            clientes = clientes.filter(Q(nome__icontains=busca) | Q(telefone__icontains=busca))
        return clientes


class ClienteDetalhe(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/clientes/<id>/   dados de um cliente
    PUT    /api/clientes/<id>/   altera o cliente
    DELETE /api/clientes/<id>/   exclui o cliente
    """
    queryset = Cliente.objects.all()
    serializer_class = ClienteSerializer


@api_view(['GET'])
def vendas_do_cliente(request, pk):
    """GET /api/clientes/<id>/vendas/  tudo o que foi vendido para o cliente, com o total."""
    cliente = generics.get_object_or_404(Cliente, pk=pk)
    vendas = cliente.vendas.filter(status='finalizada').order_by('-data_hora').prefetch_related('itens__produto')
    total = sum((venda.valor_total for venda in vendas), 0)
    return Response({'vendas': VendaSerializer(vendas, many=True).data, 'total': total})


# ---------- Caixa ----------

@api_view(['GET'])
def caixa_atual(request):
    """Mostra a sessão de caixa aberta (ou null) e o último caixa fechado."""
    sessao = _sessao_aberta()
    ultimo_fechado = CaixaSessao.objects.filter(status='fechado').order_by('-data_fechamento').first()
    return Response({
        'sessao_aberta': CaixaSessaoSerializer(sessao).data if sessao else None,
        'ultimo_fechado': CaixaSessaoSerializer(ultimo_fechado).data if ultimo_fechado else None,
    })


@api_view(['POST'])
def abrir_caixa(request):
    if _sessao_aberta():
        return Response({'erro': 'Já existe um caixa aberto.'}, status=status.HTTP_400_BAD_REQUEST)

    dados = AbrirCaixaSerializer(data=request.data)
    dados.is_valid(raise_exception=True)

    sessao = CaixaSessao.objects.create(usuario=request.user,
                                        valor_abertura=dados.validated_data['valor_abertura'])
    return Response(CaixaSessaoSerializer(sessao).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def fechar_caixa(request):
    sessao = _sessao_aberta()
    if sessao is None:
        return Response({'erro': 'Não há caixa aberto.'}, status=status.HTTP_400_BAD_REQUEST)

    dados = FecharCaixaSerializer(data=request.data)
    dados.is_valid(raise_exception=True)

    diferenca = sessao.fechar_caixa(dados.validated_data['valor_informado'])
    return Response({'sessao': CaixaSessaoSerializer(sessao).data, 'diferenca': diferenca})


# ---------- Vendas ----------

@api_view(['POST'])
def criar_venda(request):
    """
    Recebe o carrinho do Angular e registra a venda:
    { "forma_pagamento": "pix", "cliente_id": 5, "itens": [{"produto_id": 1, "quantidade": 2}] }
    (cliente_id é opcional)

    O preço vem do banco de dados (nunca do navegador), e se faltar estoque
    nada é salvo.
    """
    sessao = _sessao_aberta()
    if sessao is None:
        return Response({'erro': 'Abra o caixa antes de vender.'}, status=status.HTTP_400_BAD_REQUEST)

    dados = NovaVendaSerializer(data=request.data)
    dados.is_valid(raise_exception=True)

    try:
        with transaction.atomic():
            venda = Venda.objects.create(caixa_sessao=sessao,
                                         cliente=dados.validated_data.get('cliente_id'),
                                         forma_pagamento=dados.validated_data['forma_pagamento'])
            for item in dados.validated_data['itens']:
                produto = item['produto_id']
                ItemVenda.objects.create(venda=venda, produto=produto, quantidade=item['quantidade'],
                                         preco_unitario=produto.preco_venda, subtotal=0)
            venda.finalizar_venda()
    except ValueError as erro:
        return Response({'erro': str(erro)}, status=status.HTTP_400_BAD_REQUEST)

    return Response(VendaSerializer(venda).data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
def vendas_do_dia(request):
    """
    Vendas finalizadas, com o total.

    Sem parâmetro: vendas do caixa aberto.
    Com ?data=2026-11-03: todas as vendas daquele dia (horário de Brasília),
    de qualquer caixa — serve para consultar dias anteriores.
    """
    texto_data = request.query_params.get('data')
    if texto_data:
        try:
            data = parse_date(texto_data) if len(texto_data) == 10 else None
        except ValueError:  # formato certo, mas data impossível (ex.: 2026-02-30)
            data = None
        if data is None:
            return Response({'erro': 'Data inválida. Use o formato AAAA-MM-DD.'},
                            status=status.HTTP_400_BAD_REQUEST)
        vendas = Venda.objects.filter(status='finalizada', data_hora__date=data)
    else:
        sessao = _sessao_aberta()
        if sessao is None:
            return Response({'erro': 'Não há caixa aberto.'}, status=status.HTTP_400_BAD_REQUEST)
        vendas = sessao.vendas.filter(status='finalizada')

    vendas = vendas.order_by('-data_hora').select_related('cliente').prefetch_related('itens__produto')
    total = sum((venda.valor_total for venda in vendas), 0)
    return Response({'vendas': VendaSerializer(vendas, many=True).data, 'total': total})
