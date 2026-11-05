"""
Serializers convertem os objetos do Django (modelos) em JSON, que é o formato
que o Angular entende, e validam o JSON que chega do Angular.
"""
from decimal import Decimal

from rest_framework import serializers

from clientes.models import Cliente
from produtos.models import Produto
from vendas.models import CaixaSessao, ItemVenda, Venda


class ProdutoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Produto
        fields = ['id', 'nome', 'codigo_barras', 'preco_venda', 'tipo', 'quantidade_estoque', 'ativo']


class ClienteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cliente
        fields = ['id', 'nome', 'telefone', 'endereco', 'observacoes', 'criado_em']
        read_only_fields = ['criado_em']

    def validate_nome(self, valor):
        valor = valor.strip()
        if not valor:
            raise serializers.ValidationError('Informe o nome do cliente.')
        return valor


class CaixaSessaoSerializer(serializers.ModelSerializer):
    usuario = serializers.CharField(source='usuario.username', read_only=True)

    class Meta:
        model = CaixaSessao
        fields = ['id', 'usuario', 'status', 'valor_abertura', 'data_abertura',
                  'valor_fechamento', 'data_fechamento']


class ItemVendaSerializer(serializers.ModelSerializer):
    produto_nome = serializers.CharField(source='produto.nome', read_only=True)

    class Meta:
        model = ItemVenda
        fields = ['produto', 'produto_nome', 'quantidade', 'preco_unitario', 'subtotal']


class VendaSerializer(serializers.ModelSerializer):
    itens = ItemVendaSerializer(many=True, read_only=True)
    forma_pagamento_display = serializers.CharField(source='get_forma_pagamento_display', read_only=True)
    # default=None: se a venda não tem cliente, manda null em vez de dar erro
    cliente_nome = serializers.CharField(source='cliente.nome', read_only=True, default=None)

    class Meta:
        model = Venda
        fields = ['id', 'data_hora', 'status', 'forma_pagamento', 'forma_pagamento_display',
                  'valor_total', 'cliente', 'cliente_nome', 'itens']


# ---- Dados que o Angular envia (entrada) ----

class AbrirCaixaSerializer(serializers.Serializer):
    valor_abertura = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class FecharCaixaSerializer(serializers.Serializer):
    valor_informado = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class NovoItemSerializer(serializers.Serializer):
    produto_id = serializers.PrimaryKeyRelatedField(queryset=Produto.objects.filter(ativo=True))
    quantidade = serializers.DecimalField(max_digits=10, decimal_places=3, min_value=Decimal('0.001'))


class NovaVendaSerializer(serializers.Serializer):
    forma_pagamento = serializers.ChoiceField(choices=Venda.FORMA_PAGAMENTO_CHOICES)
    # Opcional: pode não vir, ou vir null (venda sem cliente)
    cliente_id = serializers.PrimaryKeyRelatedField(queryset=Cliente.objects.all(), required=False,
                                                    allow_null=True)
    itens = NovoItemSerializer(many=True, allow_empty=False)
