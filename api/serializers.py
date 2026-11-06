"""
Serializers convertem os objetos do Django (modelos) em JSON, que é o formato
que o Angular entende, e validam o JSON que chega do Angular.
"""
from decimal import Decimal

from rest_framework import serializers

from clientes.models import Cliente
from produtos.models import Produto
from vendas.models import CaixaSessao, ItemVenda, MovimentoCaixa, Venda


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
        fields = ['id', 'usuario', 'status', 'valor_abertura', 'data_abertura', 'valor_fechamento',
                  'informado_pix', 'informado_debito', 'informado_credito', 'data_fechamento']


class MovimentoCaixaSerializer(serializers.ModelSerializer):
    """Sangria (tira dinheiro da gaveta) ou reforço (coloca dinheiro na gaveta)."""
    tipo_display = serializers.CharField(source='get_tipo_display', read_only=True)
    valor = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))

    class Meta:
        model = MovimentoCaixa
        fields = ['id', 'tipo', 'tipo_display', 'valor', 'descricao', 'data_hora', 'cancelado', 'cancelado_em']
        read_only_fields = ['data_hora', 'cancelado', 'cancelado_em']

    def validate_descricao(self, valor):
        return valor.strip()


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
    # true quando a venda ainda pode ser cancelada (finalizada e do caixa aberto)
    pode_cancelar = serializers.SerializerMethodField()

    class Meta:
        model = Venda
        fields = ['id', 'data_hora', 'status', 'forma_pagamento', 'forma_pagamento_display',
                  'valor_total', 'cliente', 'cliente_nome', 'caixa_sessao', 'cancelada_em', 'pode_cancelar', 'itens']

    def get_pode_cancelar(self, venda):
        return venda.status == 'finalizada' and venda.caixa_sessao.status == 'aberto'


class ConferenciaFormaSerializer(serializers.Serializer):
    """Uma linha da conferência: esperado x informado de uma forma de pagamento."""
    forma = serializers.CharField()
    nome = serializers.CharField()
    esperado = serializers.DecimalField(max_digits=12, decimal_places=2)
    informado = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)
    diferenca = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)


class ResumoCaixaSerializer(serializers.Serializer):
    """Números do caixa (CaixaSessao.resumo) para conferência."""
    quantidade_vendas = serializers.IntegerField()
    vendas_canceladas = serializers.IntegerField()
    total_vendas = serializers.DecimalField(max_digits=12, decimal_places=2)
    vendas_por_forma = serializers.DictField(child=serializers.DecimalField(max_digits=12, decimal_places=2))
    vendas_a_prazo = serializers.DecimalField(max_digits=12, decimal_places=2)
    reforcos = serializers.DecimalField(max_digits=12, decimal_places=2)
    sangrias = serializers.DecimalField(max_digits=12, decimal_places=2)
    dinheiro_esperado = serializers.DecimalField(max_digits=12, decimal_places=2)
    total_esperado = serializers.DecimalField(max_digits=12, decimal_places=2)
    conferencia = ConferenciaFormaSerializer(many=True)
    total_informado = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)
    diferenca = serializers.DecimalField(max_digits=12, decimal_places=2, allow_null=True)
    conferencia_completa = serializers.BooleanField()


class CaixaComResumoSerializer(CaixaSessaoSerializer):
    """Caixa + resumo, usado no histórico de caixas."""
    resumo = serializers.SerializerMethodField()

    class Meta(CaixaSessaoSerializer.Meta):
        fields = CaixaSessaoSerializer.Meta.fields + ['resumo']

    def get_resumo(self, sessao):
        return ResumoCaixaSerializer(sessao.resumo()).data


# ---- Dados que o Angular envia (entrada) ----

class AbrirCaixaSerializer(serializers.Serializer):
    valor_abertura = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class FecharCaixaSerializer(serializers.Serializer):
    """Valores conferidos no fechamento."""
    valor_informado = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)  # dinheiro na gaveta
    valor_pix = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)        # extrato do Pix
    valor_debito = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)     # maquininha
    valor_credito = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)    # maquininha


class NovoItemSerializer(serializers.Serializer):
    produto_id = serializers.PrimaryKeyRelatedField(queryset=Produto.objects.filter(ativo=True))
    quantidade = serializers.DecimalField(max_digits=10, decimal_places=3, min_value=Decimal('0.001'))


class NovaVendaSerializer(serializers.Serializer):
    forma_pagamento = serializers.ChoiceField(choices=Venda.FORMA_PAGAMENTO_CHOICES)
    # Opcional: pode não vir, ou vir null (venda sem cliente)
    cliente_id = serializers.PrimaryKeyRelatedField(queryset=Cliente.objects.all(), required=False,
                                                    allow_null=True)
    itens = NovoItemSerializer(many=True, allow_empty=False)

    def validate(self, dados):
        # Venda à prazo precisa de cliente: é quem vai pagar depois
        if dados['forma_pagamento'] == 'prazo' and not dados.get('cliente_id'):
            raise serializers.ValidationError({'erro': 'Escolha o cliente para vender à prazo.'})
        return dados
