const itens = document.querySelectorAll('li[data-quantidade]');

let total = 0;

itens.forEach(function(item) {
    const quantidade = parseFloat(item.dataset.quantidade);
    const preco = parseFloat(item.dataset.preco);
    total += quantidade * preco;
});

const totalElemento = document.getElementById('total-carrinho');
totalElemento.textContent = total.toFixed(2);