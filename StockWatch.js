
/* =====================================
   STOCKWATCH - INTERAÇÃO DOS SETORES
===================================== */

// 1. Selecionar os elementos do HTML

const botoesSetores = document.querySelectorAll(".cartao-setor");

const imagemSetor = document.getElementById("imagemSetor");
const codigoSetor = document.getElementById("codigoSetor");
const nomeSetor = document.getElementById("nomeSetor");
const statusSetor = document.getElementById("statusSetor");

const quantidadeProdutos = document.getElementById("quantidadeProdutosSetor");
const unidadesSetor = document.getElementById("unidadesSetor");
const ocupacaoSetor = document.getElementById("ocupacaoSetor");

const textoOcupacao = document.getElementById("textoOcupacao");
const barraOcupacao = document.getElementById("barraOcupacao");

const tituloSetorProdutos = document.getElementById("tituloSetorProdutos");
const tabelaProdutos = document.getElementById("tabelaProdutosSetor");


// 2. Função para atualizar os detalhes do setor

function atualizarSetor(botao) {

    // Informações do botão clicado
    const codigo = botao.dataset.setor;
    const nome = botao.querySelector("span:last-child").textContent;
    const imagem = botao.querySelector("img").src;

    const indicadorStatus = botao.querySelector(".indicador-status");

    // Atualizar identificação
    codigoSetor.textContent = codigo;
    nomeSetor.textContent = nome;
    imagemSetor.src = imagem;
    imagemSetor.alt = nome;

    tituloSetorProdutos.textContent = codigo;

    // Atualizar status
    let status = "Normal";

    if (indicadorStatus.classList.contains("status-atencao")) {
        status = "Atenção";
    }

    if (indicadorStatus.classList.contains("status-critico")) {
        status = "Crítico";
    }

    statusSetor.className = "status-badge";

    if (status === "Normal") {

        statusSetor.classList.add("normal");
        statusSetor.innerHTML =
            '<i class="fa-solid fa-circle-check"></i> Normal';

    } else if (status === "Atenção") {

        statusSetor.classList.add("atencao");
        statusSetor.innerHTML =
            '<i class="fa-solid fa-triangle-exclamation"></i> Atenção';

    } else {

        statusSetor.classList.add("critico");
        statusSetor.innerHTML =
            '<i class="fa-solid fa-circle-exclamation"></i> Crítico';

    }

    // Atualizar estatísticas
    const produtos = Number(botao.dataset.produtos || 0);
    const unidades = Number(botao.dataset.unidades || 0);
    const ocupacao = Number(botao.dataset.ocupacao || 0);

    quantidadeProdutos.textContent = produtos;
    unidadesSetor.textContent = unidades;
    ocupacaoSetor.textContent = ocupacao + "%";

    textoOcupacao.textContent = ocupacao + "%";
    barraOcupacao.style.width = ocupacao + "%";

    // Atualizar botão selecionado
    botoesSetores.forEach(function(outroBotao) {

        outroBotao.classList.remove("selecionado");
        outroBotao.setAttribute("aria-pressed", "false");

    });

    botao.classList.add("selecionado");
    botao.setAttribute("aria-pressed", "true");

    // Atualizar tabela de produtos
    tabelaProdutos.innerHTML = `
        <tr>
            <td colspan="6" class="estado-vazio">
                <i class="fa-solid fa-box-open"></i>

                <strong>Nenhum produto cadastrado</strong>

                <span>
                    Os produtos do setor ${codigo} serão exibidos aqui.
                </span>
            </td>
        </tr>
    `;
}


// 3. Detectar cliques nos setores

botoesSetores.forEach(function(botao) {

    botao.addEventListener("click", function() {

        atualizarSetor(botao);

    });

});


// 4. Carregar o setor inicialmente selecionado

const setorInicial = document.querySelector(
    ".cartao-setor.selecionado"
);

if (setorInicial) {
    atualizarSetor(setorInicial);
}
