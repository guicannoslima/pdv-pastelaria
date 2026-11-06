from django.db import models
from django.contrib.auth.models import User
from produtos.models import Produto
from django.db import transaction
from django.utils import timezone
from decimal import Decimal

class CaixaSessao(models.Model):
    STATUS_CHOICES = [
        ('aberto', 'Aberto'),
        ('fechado', 'Fechado'),
    ]

    usuario = models.ForeignKey(User, on_delete=models.PROTECT)
    valor_abertura = models.DecimalField(max_digits=10, decimal_places=2)
    data_abertura = models.DateTimeField(auto_now_add=True)
    # Valores informados no fechamento. valor_fechamento é o dinheiro contado na gaveta;
    # os outros vêm do extrato do Pix e do relatório da maquininha. Ficam vazios
    # em caixas fechados antes da conferência por forma de pagamento existir.
    valor_fechamento = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    informado_pix = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    informado_debito = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    informado_credito = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    data_fechamento = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=7, choices=STATUS_CHOICES, default='aberto')

    def informado(self, forma):
        """Valor informado no fechamento para a forma de pagamento (None se não foi informado)."""
        return {
            'dinheiro': self.valor_fechamento,
            'pix': self.informado_pix,
            'debito': self.informado_debito,
            'credito': self.informado_credito,
        }[forma]

    def resumo(self):
        """
        Números do caixa para conferência. Vendas canceladas e movimentos
        desfeitos não entram na conta.

        Esperado de cada forma de pagamento:
          dinheiro = abertura + vendas em dinheiro + reforços - sangrias (o que deve ter na gaveta)
          pix, débito, crédito = o que foi vendido em cada um
        No caixa fechado, cada forma tem o valor informado e a diferença
        (positivo = sobrou, negativo = faltou). A diferença total soma só as
        formas que foram informadas: caixas antigos só têm o dinheiro.
        """
        zero = Decimal('0')
        finalizadas = self.vendas.filter(status='finalizada')
        por_forma = {forma: zero for forma, _nome in Venda.FORMA_PAGAMENTO_CHOICES}
        for linha in finalizadas.values('forma_pagamento').annotate(total=models.Sum('valor_total')):
            por_forma[linha['forma_pagamento']] = linha['total']

        movimentos = self.movimentos.filter(cancelado=False)
        reforcos = movimentos.filter(tipo='reforco').aggregate(t=models.Sum('valor'))['t'] or zero
        sangrias = movimentos.filter(tipo='sangria').aggregate(t=models.Sum('valor'))['t'] or zero

        esperado = self.valor_abertura + por_forma['dinheiro'] + reforcos - sangrias

        fechado = self.status == 'fechado'
        conferencia = []
        for forma, nome in Venda.FORMA_PAGAMENTO_CHOICES:
            if forma not in Venda.FORMAS_DO_CAIXA:
                continue  # venda à prazo não entra na conferência
            esperado_forma = esperado if forma == 'dinheiro' else por_forma[forma]
            informado = self.informado(forma) if fechado else None
            conferencia.append({
                'forma': forma,
                'nome': nome,
                'esperado': esperado_forma,
                'informado': informado,
                'diferenca': None if informado is None else informado - esperado_forma,
            })

        conferidas = [linha for linha in conferencia if linha['informado'] is not None]
        diferenca = sum((linha['diferenca'] for linha in conferidas), zero) if conferidas else None

        return {
            'quantidade_vendas': finalizadas.count(),
            'vendas_canceladas': self.vendas.filter(status='cancelada').count(),
            'total_vendas': sum(por_forma.values(), zero),  # inclui as vendas à prazo
            'vendas_por_forma': por_forma,
            # Vendidas à prazo: o cliente paga depois, então ficam fora do caixa do dia
            'vendas_a_prazo': por_forma['prazo'],
            'reforcos': reforcos,
            'sangrias': sangrias,
            'dinheiro_esperado': esperado,
            # Tudo o que o caixa deve ter: gaveta + Pix + débito + crédito (venda à prazo fica de fora)
            'total_esperado': esperado + por_forma['pix'] + por_forma['debito'] + por_forma['credito'],
            'conferencia': conferencia,
            # Só existem em caixa fechado: soma das formas que foram informadas
            'total_informado': sum((linha['informado'] for linha in conferidas), zero) if conferidas else None,
            'diferenca': diferenca,
            # False em caixas antigos, conferidos só pelo dinheiro
            'conferencia_completa': fechado and len(conferidas) == len(conferencia),
        }

    def dinheiro_esperado(self):
        """Quanto deveria ter em dinheiro na gaveta agora (ver resumo)."""
        return self.resumo()['dinheiro_esperado']

    def conferir_gaveta_apos(self, retirada, mensagem):
        """
        Impede que uma ação deixe a gaveta "negativa" (ex.: desfazer um reforço
        cujo dinheiro já saiu numa sangria).
        """
        disponivel = self.dinheiro_esperado()
        if retirada > disponivel:
            disponivel_texto = f'{disponivel:.2f}'.replace('.', ',')
            raise ValueError(f'{mensagem} Dinheiro na gaveta: R$ {disponivel_texto}')

    def fechar_caixa(self, valor_informado, pix=None, debito=None, credito=None):
        """
        Fecha o caixa com os valores conferidos: dinheiro contado na gaveta
        (valor_informado) e, de preferência, Pix, débito e crédito.
        Devolve a diferença total (positivo = sobrou, negativo = faltou).
        """
        with transaction.atomic():
            if self.status == 'fechado':
                raise ValueError('O caixa já está fechado.')

            self.valor_fechamento = valor_informado
            self.informado_pix = pix
            self.informado_debito = debito
            self.informado_credito = credito
            self.data_fechamento = timezone.now()
            self.status = 'fechado'
            self.save()
            diferenca = self.resumo()['diferenca']

        return diferenca

    def __str__(self):
        return f'Caixa {self.id} - {self.status}'

    class Meta:
        verbose_name = 'Sessão de Caixa'
        verbose_name_plural = 'Sessões de Caixa'

class Venda(models.Model):

    STATUS_CHOICES = [
        ('pendente', 'Pendente'),
        ('finalizada', 'Finalizada'),
        ('cancelada', 'Cancelada'),
    ]

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pendente')

    FORMA_PAGAMENTO_CHOICES = [
        ('dinheiro', 'Dinheiro'),
        ('pix', 'Pix'),
        ('debito', 'Cartão de Débito'),
        ('credito', 'Cartão de Crédito'),
        ('prazo', 'Venda à prazo'),  # o cliente paga depois: não entra no caixa do dia
    ]

    # Formas que entram no caixa do dia e são conferidas no fechamento.
    # "prazo" fica de fora: o dinheiro só entra quando o cliente pagar.
    FORMAS_DO_CAIXA = ['dinheiro', 'pix', 'debito', 'credito']

    caixa_sessao = models.ForeignKey(CaixaSessao, on_delete=models.PROTECT, related_name='vendas')
    # Opcional: a venda pode ou não ter cliente. Se o cliente for excluído,
    # as vendas dele são excluídas junto (CASCADE).
    cliente = models.ForeignKey('clientes.Cliente', on_delete=models.CASCADE, null=True, blank=True,
                                related_name='vendas')
    forma_pagamento = models.CharField(max_length=8, choices=FORMA_PAGAMENTO_CHOICES)
    valor_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    data_hora = models.DateTimeField(auto_now_add=True)
    cancelada_em = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f'Venda {self.id} - R$ {self.valor_total}'

    def cancelar_venda(self):
        """
        Desfaz a venda: devolve o estoque (do produto ou dos insumos da receita)
        e marca como cancelada. A venda não é apagada, para ficar no histórico.
        Só vale para vendas do caixa aberto: caixa fechado já foi conferido.
        """
        with transaction.atomic():
            # Relê travando a linha, para dois cliques seguidos não devolverem o estoque duas vezes
            venda = Venda.objects.select_for_update().select_related('caixa_sessao').get(pk=self.pk)
            if venda.status != 'finalizada':
                raise ValueError('Só é possível cancelar uma venda finalizada.')
            if venda.caixa_sessao.status != 'aberto':
                raise ValueError('Esta venda é de um caixa já fechado e não pode mais ser cancelada.')
            if venda.forma_pagamento == 'dinheiro':
                venda.caixa_sessao.conferir_gaveta_apos(
                    venda.valor_total, 'Não há dinheiro suficiente na gaveta para devolver esta venda.')

            for item in venda.itens.select_related('produto'):
                produto = item.produto
                if produto.tipo == 'simples':
                    produto.quantidade_estoque = (produto.quantidade_estoque or 0) + item.quantidade
                    produto.save(update_fields=['quantidade_estoque'])
                elif produto.tipo == 'composto':
                    for receita_item in produto.receita.select_related('insumo'):
                        insumo = receita_item.insumo
                        insumo.quantidade_atual += receita_item.quantidade_necessaria * item.quantidade
                        insumo.save(update_fields=['quantidade_atual'])

            venda.status = 'cancelada'
            venda.cancelada_em = timezone.now()
            venda.save(update_fields=['status', 'cancelada_em'])
            self.status, self.cancelada_em = venda.status, venda.cancelada_em

    def finalizar_venda(self):
        with transaction.atomic():
            total = 0

            if self.status == 'finalizada':
                raise ValueError('A venda já foi finalizada.')

            for item in self.itens.all():
                produto = item.produto
                if produto.tipo == 'simples':
                    if produto.quantidade_estoque < item.quantidade:
                        raise ValueError(f'Estoque insuficiente para o produto {produto.nome}')
                elif produto.tipo == 'composto':
                    for receita_item in produto.receita.all():
                        insumo = receita_item.insumo
                        if insumo.quantidade_atual < receita_item.quantidade_necessaria * item.quantidade:
                                    raise ValueError(f'Estoque insuficiente para o insumo {insumo.nome} do produto {produto.nome}')
            for item in self.itens.all():
                item.subtotal = item.quantidade * item.preco_unitario
                item.save()
                total += item.subtotal

                produto = item.produto

                if produto.tipo == 'simples':
                    produto.quantidade_estoque -= item.quantidade
                    produto.save()

                elif produto.tipo == 'composto':
                    for receita_item in produto.receita.all():
                        insumo = receita_item.insumo
                        insumo.quantidade_atual -= receita_item.quantidade_necessaria * item.quantidade
                        insumo.save()

            self.valor_total = total
            self.status = 'finalizada'
            self.save()

    class Meta:
        verbose_name = 'Venda'
        verbose_name_plural = 'Vendas'

class ItemVenda(models.Model):
    venda = models.ForeignKey(Venda, on_delete=models.CASCADE, related_name='itens')
    produto = models.ForeignKey(Produto, on_delete=models.PROTECT)
    quantidade = models.DecimalField(max_digits=10, decimal_places=3)
    preco_unitario = models.DecimalField(max_digits=8, decimal_places=2)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f'{self.quantidade} x {self.produto.nome}'

    class Meta:
        verbose_name = 'Item da Venda'
        verbose_name_plural = 'Itens da Venda'

class MovimentoCaixa(models.Model):
    TIPO_CHOICES = [
        ('sangria', 'Sangria'),
        ('reforco', 'Reforço'),
    ]

    caixa_sessao = models.ForeignKey(CaixaSessao, on_delete=models.PROTECT, related_name='movimentos')
    tipo = models.CharField(max_length=7, choices=TIPO_CHOICES)
    valor = models.DecimalField(max_digits=10, decimal_places=2)
    descricao = models.CharField(max_length=200, blank=True)
    data_hora = models.DateTimeField(auto_now_add=True)
    # Movimento desfeito: continua no histórico, mas não entra na conta da gaveta
    cancelado = models.BooleanField(default=False)
    cancelado_em = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f'{self.tipo} - R$ {self.valor}'

    def desfazer(self):
        """Desfaz a sangria ou o reforço (só no caixa aberto)."""
        with transaction.atomic():
            movimento = MovimentoCaixa.objects.select_for_update().select_related('caixa_sessao').get(pk=self.pk)
            if movimento.cancelado:
                raise ValueError('Este movimento já foi desfeito.')
            if movimento.caixa_sessao.status != 'aberto':
                raise ValueError('Este movimento é de um caixa já fechado e não pode mais ser desfeito.')
            if movimento.tipo == 'reforco':
                # Desfazer um reforço tira o dinheiro de volta da gaveta
                movimento.caixa_sessao.conferir_gaveta_apos(
                    movimento.valor, 'Não dá para desfazer este reforço: o dinheiro já saiu da gaveta.')

            movimento.cancelado = True
            movimento.cancelado_em = timezone.now()
            movimento.save(update_fields=['cancelado', 'cancelado_em'])
            self.cancelado, self.cancelado_em = movimento.cancelado, movimento.cancelado_em

    class Meta: 
        verbose_name = 'Movimento de Caixa'
        verbose_name_plural = 'Movimentos de Caixa'