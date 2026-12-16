
// ==========================================
// ARMAZENAMENTO DE DADOS
// ==========================================

const CHAVE_STORAGE = "stockwatch";

function carregarDados() {
    try {
        return JSON.parse(localStorage.getItem(CHAVE_STORAGE)) || {};
    } catch {
        return {};
    }
}

const dados = carregarDados();

let produtos = dados.produtos || [];
let historico = dados.historico || [];

function salvarDados() {
    try {
        localStorage.setItem(CHAVE_STORAGE, JSON.stringify({
            produtos,
            historico
        }));

        return true;
    } catch {
        const dadosSalvos = carregarDados();

        produtos = dadosSalvos.produtos || [];
        historico = dadosSalvos.historico || [];

        alert("Não foi possível salvar os dados.");
        atualizarSistema();

        return false;
    }
}

function elemento(id) {
    return document.getElementById(id);
}

function gerarId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// Evita que textos cadastrados sejam interpretados como HTML.
function escaparHTML(texto) {
    return String(texto).replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}


// ==========================================
// NAVEGAÇÃO ENTRE TELAS
// ==========================================

const botoesMenu = document.querySelectorAll("[data-page]");
const paginas = document.querySelectorAll(".pagina");

const titulos = {
    dashboard: "Dashboard",
    produtos: "Produtos",
    prateleiras: "Prateleiras",
    alertas: "Alertas",
    historico: "Movimentações"
};

function abrirPagina(pagina) {

    paginas.forEach(item => {
        item.hidden = item.id !== pagina;
    });

    botoesMenu.forEach(botao => {
        botao.classList.toggle(
            "active",
            botao.dataset.page === pagina
        );
    });

    elemento("tituloPagina").textContent = titulos[pagina];

    atualizarSistema();
}

botoesMenu.forEach(botao => {
    botao.addEventListener("click", () => {
        abrirPagina(botao.dataset.page);
    });
});


// ==========================================
// CADASTRO DE PRODUTOS
// ==========================================

const modalProduto = elemento("modalProduto");
const formProduto = elemento("formProduto");

function abrirFormulario(id = null) {

    formProduto.reset();

    elemento("produtoId").value = "";
    elemento("quantidade").value = 1;
    elemento("estoqueMinimo").value = 5;

    elemento("tituloModal").textContent = "Cadastrar produto";

    if (id) {

        const produto = produtos.find(p => p.id === id);

        if (!produto) return;

        elemento("tituloModal").textContent = "Editar produto";

        elemento("produtoId").value = produto.id;
        elemento("nome").value = produto.nome;
        elemento("categoria").value = produto.categoria;
        elemento("lote").value = produto.lote;
        elemento("quantidade").value = produto.quantidade;
        elemento("estoqueMinimo").value = produto.estoqueMinimo;
        elemento("validade").value = produto.validade;
        elemento("prateleira").value = produto.prateleira;
    }

    modalProduto.showModal();
}

function fecharFormulario() {
    modalProduto.close();
}

formProduto.addEventListener("submit", function(event) {

    event.preventDefault();

    const id = elemento("produtoId").value;

    const produto = {
        id: id || gerarId(),
        nome: elemento("nome").value.trim(),
        categoria: elemento("categoria").value.trim(),
        lote: elemento("lote").value.trim(),
        quantidade: Number(elemento("quantidade").value),
        estoqueMinimo: Number(elemento("estoqueMinimo").value),
        validade: elemento("validade").value,
        prateleira: elemento("prateleira").value.trim().toUpperCase()
    };

    if (
        !produto.nome ||
        !produto.categoria ||
        !produto.lote ||
        !produto.validade ||
        !produto.prateleira
    ) {
        alert("Preencha todos os campos!");
        return;
    }

    if (
        !Number.isSafeInteger(produto.quantidade) ||
        !Number.isSafeInteger(produto.estoqueMinimo) ||
        produto.quantidade < 0 ||
        produto.estoqueMinimo < 0
    ) {
        alert("Informe quantidades válidas!");
        return;
    }

    const duplicado = produtos.some(p =>
        p.id !== produto.id &&
        p.nome.toLowerCase() === produto.nome.toLowerCase() &&
        p.lote.toLowerCase() === produto.lote.toLowerCase() &&
        p.prateleira === produto.prateleira
    );

    if (duplicado) {
        alert("Esse lote já está cadastrado nessa prateleira!");
        return;
    }

    if (id) {

        const index = produtos.findIndex(p => p.id === id);

        if (index === -1) return;

        const diferenca =
            produto.quantidade - produtos[index].quantidade;

        produtos[index] = produto;

        registrarHistorico(produto, "Edição", diferenca);

    } else {

        produtos.push(produto);

        registrarHistorico(
            produto,
            "Cadastro",
            produto.quantidade
        );
    }

    if (!salvarDados()) return;

    fecharFormulario();
    atualizarSistema();

    mostrarNotificacao(
        id
            ? "Produto atualizado com sucesso!"
            : "Produto cadastrado com sucesso!"
    );
});


// ==========================================
// EXCLUSÃO DE PRODUTOS
// ==========================================

function excluirProduto(id) {

    const produto = produtos.find(p => p.id === id);

    if (!produto) return;

    const confirmar = confirm(
        `Deseja realmente excluir "${produto.nome}"?`
    );

    if (!confirmar) return;

    produtos = produtos.filter(p => p.id !== id);

    registrarHistorico(
        { ...produto, quantidade: 0 },
        "Exclusão",
        -produto.quantidade
    );

    if (!salvarDados()) return;

    atualizarSistema();

    mostrarNotificacao("Produto excluído com sucesso!");
}


// ==========================================
// CONTROLE DE VALIDADE
// ==========================================

function calcularDias(validade) {

    const hoje = new Date();

    const [ano, mes, dia] = validade.split("-").map(Number);

    const dataAtual = Date.UTC(
        hoje.getFullYear(),
        hoje.getMonth(),
        hoje.getDate()
    );

    const dataValidade = Date.UTC(ano, mes - 1, dia);

    return Math.round(
        (dataValidade - dataAtual) / (1000 * 60 * 60 * 24)
    );
}

function verificarStatus(produto) {

    const dias = calcularDias(produto.validade);

    if (dias < 0) {
        return "vencido";
    }

    if (dias <= 7) {
        return "vencendo";
    }

    return "disponivel";
}

function estoqueBaixo(produto) {
    return produto.quantidade <= produto.estoqueMinimo;
}

function formatarData(data) {

    return new Date(data + "T12:00:00")
        .toLocaleDateString("pt-BR");
}

function criarStatus(produto) {

    const status = verificarStatus(produto);

    const textos = {
        disponivel: "Em dia",
        vencendo: "A vencer",
        vencido: "Vencido"
    };

    let html = `
        <span class="status ${status}">
            ${textos[status]}
        </span>
    `;

    if (estoqueBaixo(produto)) {

        html += `
            <span class="status baixo">
                Estoque baixo
            </span>
        `;
    }

    return html;
}


// ==========================================
// LISTAGEM DE PRODUTOS
// ==========================================

function listarProdutos() {

    const tabela = elemento("tabelaProdutos");

    const pesquisa = elemento("pesquisa")
        .value.toLowerCase().trim();

    const filtro = elemento("filtroStatus").value;

    const produtosFiltrados = produtos.filter(produto => {

        const correspondePesquisa = [
            produto.nome,
            produto.categoria,
            produto.lote,
            produto.prateleira
        ].some(valor => valor.toLowerCase().includes(pesquisa));

        const correspondeFiltro =
            filtro === "todos" ||
            (filtro === "baixo" && estoqueBaixo(produto)) ||
            verificarStatus(produto) === filtro;

        return correspondePesquisa && correspondeFiltro;
    });

    tabela.innerHTML = "";

    if (produtosFiltrados.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="8" class="vazio">
                    Nenhum produto encontrado.
                </td>
            </tr>
        `;

        return;
    }

    produtosFiltrados.forEach(produto => {

        tabela.innerHTML += `
            <tr>
                <td>${escaparHTML(produto.nome)}</td>

                <td>${escaparHTML(produto.categoria)}</td>

                <td>${escaparHTML(produto.lote)}</td>

                <td>${produto.quantidade} un.</td>

                <td>${formatarData(produto.validade)}</td>

                <td>${escaparHTML(produto.prateleira)}</td>

                <td>${criarStatus(produto)}</td>

                <td>
                    <div class="acoes">

                        <button class="btn-acao"
                                title="Movimentar estoque"
                                data-acao="movimentar"
                                data-id="${escaparHTML(produto.id)}">

                            <i class="fa-solid fa-right-left"></i>

                        </button>

                        <button class="btn-acao"
                                title="Editar produto"
                                data-acao="editar"
                                data-id="${escaparHTML(produto.id)}">

                            <i class="fa-solid fa-pen"></i>

                        </button>

                        <button class="btn-acao btn-excluir"
                                title="Excluir produto"
                                data-acao="excluir"
                                data-id="${escaparHTML(produto.id)}">

                            <i class="fa-solid fa-trash"></i>

                        </button>

                    </div>
                </td>
            </tr>
        `;
    });
}

elemento("tabelaProdutos").addEventListener("click", event => {

    const botao = event.target.closest("[data-acao]");

    if (!botao) return;

    const id = botao.dataset.id;

    switch (botao.dataset.acao) {

        case "editar":
            abrirFormulario(id);
            break;

        case "excluir":
            excluirProduto(id);
            break;

        case "movimentar":
            abrirMovimentacao(id);
            break;
    }
});

elemento("pesquisa").addEventListener("input", listarProdutos);

elemento("filtroStatus").addEventListener("change", listarProdutos);


// ==========================================
// DASHBOARD
// ==========================================

function atualizarDashboard() {

    const total = produtos.reduce(
        (soma, produto) => soma + produto.quantidade, 0
    );

    const vencidos = produtos.filter(
        p => verificarStatus(p) === "vencido"
    );

    const vencendo = produtos.filter(
        p => verificarStatus(p) === "vencendo"
    );

    const disponiveis = produtos.filter(
        p => verificarStatus(p) === "disponivel"
    );

    const produtosBaixos = produtos.filter(estoqueBaixo);

    elemento("totalProdutos").textContent = total;

    elemento("produtosVencidos").textContent = vencidos.length;

    elemento("produtosVencendo").textContent = vencendo.length;

    elemento("estoqueBaixo").textContent = produtosBaixos.length;

    elemento("totalLotes").textContent = produtos.length;

    atualizarGrafico(
        disponiveis.length,
        vencendo.length,
        vencidos.length
    );

    listarDashboard();
}

function listarDashboard() {

    const tabela = elemento("tabelaDashboard");

    const ordenados = [...produtos]
        .sort((a, b) => a.validade.localeCompare(b.validade))
        .slice(0, 6);

    tabela.innerHTML = "";

    if (ordenados.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="5" class="vazio">
                    Nenhum produto cadastrado.
                </td>
            </tr>
        `;

        return;
    }

    ordenados.forEach(produto => {

        tabela.innerHTML += `
            <tr>
                <td>${escaparHTML(produto.nome)}</td>
                <td>${escaparHTML(produto.lote)}</td>
                <td>${produto.quantidade} un.</td>
                <td>${formatarData(produto.validade)}</td>
                <td>${criarStatus(produto)}</td>
            </tr>
        `;
    });
}


// ==========================================
// GRÁFICO CIRCULAR
// ==========================================

function atualizarGrafico(disponiveis, vencendo, vencidos) {

    const total = disponiveis + vencendo + vencidos;
    const grafico = elemento("grafico");

    if (total === 0) {
        grafico.style.background = "var(--border)";
        return;
    }

    const verde = (disponiveis / total) * 100;

    const amarelo = verde + (vencendo / total) * 100;

    grafico.style.background = `
        conic-gradient(
            var(--green) 0% ${verde}%,
            var(--yellow) ${verde}% ${amarelo}%,
            var(--red) ${amarelo}% 100%
        )
    `;
}


// ==========================================
// PRATELEIRAS
// ==========================================

function listarPrateleiras() {

    const container = elemento("listaPrateleiras");
    const prateleiras = new Map();

    produtos.forEach(produto => {

        if (!prateleiras.has(produto.prateleira)) {

            prateleiras.set(produto.prateleira, []);
        }

        prateleiras.get(produto.prateleira).push(produto);
    });

    container.innerHTML = "";

    if (prateleiras.size === 0) {

        container.innerHTML = `
            <div class="painel vazio">
                Nenhuma prateleira cadastrada.
            </div>
        `;

        return;
    }

    for (const [nome, lista] of prateleiras) {

        const total = lista.reduce(
            (soma, produto) => soma + produto.quantidade, 0
        );

        let listaHTML = "";

        lista.forEach(produto => {

            listaHTML += `
                <div class="prateleira-produto">
                    <span>${escaparHTML(produto.nome)}</span>
                    <strong>${produto.quantidade} un.</strong>
                </div>
            `;
        });

        container.innerHTML += `
            <div class="prateleira-card">

                <i class="fa-solid fa-warehouse"></i>

                <h3>Prateleira ${escaparHTML(nome)}</h3>

                <p>
                    ${lista.length} lote(s) • ${total} unidades
                </p>

                ${listaHTML}

            </div>
        `;
    }
}


// ==========================================
// SISTEMA DE ALERTAS
// ==========================================

function gerarAlertas() {

    const alertas = [];

    produtos.forEach(produto => {

        const dias = calcularDias(produto.validade);

        if (dias < 0) {

            alertas.push({
                nome: produto.nome,
                lote: produto.lote,
                tipo: "vencido",
                icone: "fa-triangle-exclamation",
                cor: "vermelho",
                mensagem: `Produto vencido há ${Math.abs(dias)} dia(s).`,
                prioridade: 0
            });

        } else if (dias <= 7) {

            alertas.push({
                nome: produto.nome,
                lote: produto.lote,
                tipo: "vencendo",
                icone: "fa-clock",
                cor: "amarelo",
                mensagem: dias === 0
                    ? "O produto vence hoje!"
                    : `O produto vence em ${dias} dia(s).`,
                prioridade: 1
            });
        }

        if (estoqueBaixo(produto)) {

            alertas.push({
                nome: produto.nome,
                lote: produto.lote,
                tipo: "baixo",
                icone: "fa-arrow-trend-down",
                cor: "azul",
                mensagem: `Restam ${produto.quantidade} unidades. Estoque mínimo: ${produto.estoqueMinimo}.`,
                prioridade: 2
            });
        }
    });

    return alertas.sort((a, b) => a.prioridade - b.prioridade);
}

function atualizarAlertas() {

    const alertas = gerarAlertas();

    elemento("contadorAlertas").textContent = alertas.length;

    renderizarAlertas(
        elemento("listaAlertas"),
        alertas
    );

    renderizarAlertas(
        elemento("alertasRecentes"),
        alertas.slice(0, 3)
    );
}

function renderizarAlertas(container, alertas) {

    container.innerHTML = "";

    if (alertas.length === 0) {

        container.innerHTML = `
            <div class="vazio">
                Nenhum alerta no momento.
            </div>
        `;

        return;
    }

    alertas.forEach(alerta => {

        container.innerHTML += `
            <div class="alerta ${alerta.tipo}">

                <i class="fa-solid ${alerta.icone} ${alerta.cor}"></i>

                <div>
                    <h4>
                        ${escaparHTML(alerta.nome)}
                        - ${escaparHTML(alerta.lote)}
                    </h4>

                    <p>${escaparHTML(alerta.mensagem)}</p>
                </div>

            </div>
        `;
    });
}


// ==========================================
// MOVIMENTAÇÃO DE ESTOQUE
// ==========================================

function abrirMovimentacao(id) {

    const produto = produtos.find(p => p.id === id);

    if (!produto) return;

    elemento("formMovimentacao").reset();

    elemento("movimentacaoId").value = produto.id;

    elemento("nomeMovimentacao").textContent =
        `${produto.nome} — Estoque atual: ${produto.quantidade}`;

    elemento("modalMovimentacao").showModal();
}

elemento("formMovimentacao").addEventListener("submit", event => {

    event.preventDefault();

    const id = elemento("movimentacaoId").value;

    const tipo = elemento("tipoMovimentacao").value;

    const quantidade = Number(
        elemento("quantidadeMovimentacao").value
    );

    const produto = produtos.find(p => p.id === id);

    if (!produto) return;

    if (!Number.isSafeInteger(quantidade) || quantidade <= 0) {

        alert("Informe uma quantidade válida!");
        return;
    }

    if (tipo === "saida" && quantidade > produto.quantidade) {

        alert("Quantidade superior ao estoque disponível!");
        return;
    }

    const variacao = tipo === "entrada"
        ? quantidade
        : -quantidade;

    produto.quantidade += variacao;

    registrarHistorico(
        produto,
        tipo === "entrada" ? "Entrada" : "Saída",
        variacao
    );

    if (!salvarDados()) return;

    elemento("modalMovimentacao").close();

    atualizarSistema();

    mostrarNotificacao("Movimentação registrada com sucesso!");
});


// ==========================================
// HISTÓRICO
// ==========================================

function registrarHistorico(produto, operacao, variacao) {

    historico.unshift({
        data: new Date().toISOString(),
        produto: produto.nome,
        lote: produto.lote,
        operacao,
        variacao,
        saldo: produto.quantidade
    });
}

function listarHistorico() {

    const tabela = elemento("tabelaHistorico");

    tabela.innerHTML = "";

    if (historico.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="5" class="vazio">
                    Nenhuma movimentação registrada.
                </td>
            </tr>
        `;

        return;
    }

    historico.forEach(item => {

        const cor = item.variacao < 0
            ? "vermelho"
            : "verde";

        const variacao = item.variacao > 0
            ? "+" + item.variacao
            : item.variacao;

        tabela.innerHTML += `
            <tr>
                <td>
                    ${new Date(item.data).toLocaleString("pt-BR")}
                </td>

                <td>
                    ${escaparHTML(item.produto)}
                    - ${escaparHTML(item.lote)}
                </td>

                <td>${escaparHTML(item.operacao)}</td>

                <td class="${cor}">
                    ${variacao}
                </td>

                <td>${item.saldo} un.</td>
            </tr>
        `;
    });
}


// ==========================================
// EXPORTAR ESTOQUE PARA CSV
// ==========================================

function exportarCSV() {

    const linhas = [
        [
            "Produto",
            "Categoria",
            "Lote",
            "Quantidade",
            "Estoque mínimo",
            "Validade",
            "Prateleira"
        ]
    ];

    produtos.forEach(produto => {

        linhas.push([
            produto.nome,
            produto.categoria,
            produto.lote,
            produto.quantidade,
            produto.estoqueMinimo,
            produto.validade,
            produto.prateleira
        ]);
    });

    function formatarCelula(valor) {

        let texto = String(valor);

        // Impede que textos sejam executados como fórmulas.
        if (/^\s*[=+\-@]/.test(texto)) {
            texto = "'" + texto;
        }

        return `"${texto.replace(/"/g, '""')}"`;
    }

    const conteudo = linhas
        .map(linha => linha.map(formatarCelula).join(";"))
        .join("\r\n");

    const arquivo = new Blob(
        ["\uFEFF", conteudo],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(arquivo);

    const link = document.createElement("a");

    link.href = url;
    link.download = "StockWatch_Estoque.csv";

    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    mostrarNotificacao("Relatório exportado!");
}


// ==========================================
// NOTIFICAÇÕES
// ==========================================

function mostrarNotificacao(mensagem, erro = false) {

    const container = elemento("notificacoes");

    const notificacao = document.createElement("div");

    notificacao.className = erro
        ? "notificacao erro"
        : "notificacao";

    notificacao.innerHTML = `
        <i class="fa-solid ${
            erro ? "fa-circle-xmark" : "fa-circle-check"
        }"></i>

        <span>${escaparHTML(mensagem)}</span>
    `;

    container.appendChild(notificacao);

    setTimeout(() => {
        notificacao.remove();
    }, 4000);
}


// ==========================================
// MODO CLARO E ESCURO
// ==========================================

const btnTema = elemento("btnTema");

try {

    if (localStorage.getItem("stockwatch-tema") === "claro") {

        document.body.classList.add("tema-claro");
    }

} catch {
    // Mantém o tema escuro como padrão.
}

btnTema.addEventListener("click", () => {

    const temaClaro = document.body.classList.toggle("tema-claro");

    try {

        localStorage.setItem(
            "stockwatch-tema",
            temaClaro ? "claro" : "escuro"
        );

    } catch {

        mostrarNotificacao("Não foi possível salvar o tema.", true);
    }
});


// ==========================================
// ATUALIZAÇÃO GERAL DO SISTEMA
// ==========================================

function atualizarSistema() {

    atualizarDashboard();
    listarProdutos();
    listarPrateleiras();
    atualizarAlertas();
    listarHistorico();
}


// Atualiza os dados ao iniciar.
atualizarSistema();

// Recalcula as validades periodicamente.
setInterval(atualizarSistema, 60000);
