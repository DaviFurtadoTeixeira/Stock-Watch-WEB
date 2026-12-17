
const formCadastro = document.getElementById("formCadastro");

const inputSenha = document.getElementById("senha");

const inputConfirmarSenha = document.getElementById("confirmarSenha");

const CHAVE_USUARIOS = "stockwatch_usuarios";


// ==========================================
// MOSTRAR E OCULTAR SENHA
// ==========================================

function alternarSenha(id, botao) {

    const input = document.getElementById(id);
    const icone = botao.querySelector("i");

    const visivel = input.type === "password";

    input.type = visivel ? "text" : "password";

    icone.classList.toggle("fa-eye", !visivel);
    icone.classList.toggle("fa-eye-slash", visivel);

    botao.setAttribute(
        "aria-label",
        visivel ? "Ocultar senha" : "Mostrar senha"
    );
}


// ==========================================
// VALIDAR NOME DE USUÁRIO
// ==========================================

function validarUsuario(usuario) {

    if (usuario.length < 4) {
        return "O usuário deve possuir pelo menos 4 caracteres.";
    }

    if (usuario.length > 30) {
        return "O usuário deve possuir no máximo 30 caracteres.";
    }

    if (!/^[a-zA-Z0-9]+$/.test(usuario)) {
        return "O usuário não pode possuir caracteres especiais ou espaços.";
    }

    if (/^[0-9]+$/.test(usuario)) {
        return "O usuário não pode possuir apenas números.";
    }

    return null;
}


// ==========================================
// VALIDAR E-MAIL
// ==========================================

function validarEmail(email) {

    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return regex.test(email);
}


// ==========================================
// VALIDAR SENHA
// ==========================================

function obterRequisitos(senha) {

    return {
        reqTamanho: senha.length >= 8,
        reqMaiuscula: /[A-Z]/.test(senha),
        reqMinuscula: /[a-z]/.test(senha),
        reqNumero: /[0-9]/.test(senha),
        reqEspecial: /[^a-zA-Z0-9\s]/.test(senha)
    };
}

function validarSenha(senha) {

    return Object.values(
        obterRequisitos(senha)
    ).every(Boolean);
}


// ==========================================
// INDICADOR DE REQUISITOS DA SENHA
// ==========================================

inputSenha.addEventListener("input", atualizarForcaSenha);

function atualizarForcaSenha() {

    const senha = inputSenha.value;

    const requisitos = obterRequisitos(senha);

    const indicador = document.getElementById("indicadorForca");

    const texto = document.getElementById("textoForca");

    let pontos = 0;

    Object.entries(requisitos).forEach(([id, valido]) => {

        const item = document.getElementById(id);

        const icone = item.querySelector("i");

        item.classList.toggle("valido", valido);

        icone.classList.toggle("fa-circle", !valido);

        icone.classList.toggle("fa-circle-check", valido);

        if (valido) {
            pontos++;
        }
    });

    indicador.style.width = `${pontos * 20}%`;

    if (senha.length === 0) {

        indicador.style.width = "0%";

        texto.textContent = "Sua senha deve possuir pelo menos 8 caracteres.";

        texto.style.color = "#8b9b91";

    } else if (pontos <= 2) {

        indicador.style.background = "#ff6262";

        texto.textContent = "Senha incompleta";

        texto.style.color = "#ff6262";

    } else if (pontos === 3) {

        indicador.style.background = "#f59e0b";

        texto.textContent = "Senha quase completa";

        texto.style.color = "#f59e0b";

    } else if (pontos === 4) {

        indicador.style.background = "#eab308";

        texto.textContent = "Falta apenas um requisito";

        texto.style.color = "#eab308";

    } else {

        indicador.style.background = "#45e18d";

        texto.textContent = "Todos os requisitos atendidos";

        texto.style.color = "#45e18d";
    }
}


// ==========================================
// VERIFICAR CONFIRMAÇÃO DA SENHA
// ==========================================

function verificarConfirmacao() {

    if (
        inputConfirmarSenha.value &&
        inputSenha.value !== inputConfirmarSenha.value
    ) {

        inputConfirmarSenha.setCustomValidity(
            "As senhas não coincidem."
        );

    } else {

        inputConfirmarSenha.setCustomValidity("");
    }
}

inputSenha.addEventListener("input", verificarConfirmacao);

inputConfirmarSenha.addEventListener(
    "input",
    verificarConfirmacao
);


// ==========================================
// CARREGAR USUÁRIOS
// ==========================================

function carregarUsuarios() {

    const dados = localStorage.getItem(CHAVE_USUARIOS);

    return dados ? JSON.parse(dados) : [];
}


// ==========================================
// HASH DA SENHA PARA O PROTÓTIPO LOCAL
// ==========================================

async function gerarHashSenha(senha) {

    const salt = crypto.getRandomValues(new Uint8Array(16));

    const encoder = new TextEncoder();

    const chave = await crypto.subtle.importKey(
        "raw",
        encoder.encode(senha),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const resultado = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            hash: "SHA-256",
            salt: salt,
            iterations: 600000
        },
        chave,
        256
    );

    function converterHex(bytes) {

        return Array.from(bytes)
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join("");
    }

    return {
        hash: converterHex(new Uint8Array(resultado)),
        salt: converterHex(salt),
        iteracoes: 600000,
        algoritmo: "PBKDF2-SHA256"
    };
}


// ==========================================
// CADASTRAR USUÁRIO
// ==========================================

formCadastro.addEventListener("submit", async function(event) {

    event.preventDefault();

    const usuario = document.getElementById("usuario")
        .value.trim();

    const email = document.getElementById("email")
        .value.trim().toLowerCase();

    const senha = inputSenha.value;

    const confirmarSenha = inputConfirmarSenha.value;


    // Validar usuário

    const erroUsuario = validarUsuario(usuario);

    if (erroUsuario) {

        mostrarNotificacao(erroUsuario, true);

        return;
    }


    // Validar e-mail

    if (!validarEmail(email)) {

        mostrarNotificacao("Digite um e-mail válido!", true);

        return;
    }


    // Validar senha

    if (!validarSenha(senha)) {

        mostrarNotificacao(
            "A senha não atende a todos os requisitos!",
            true
        );

        return;
    }


    // Confirmar senha

    if (senha !== confirmarSenha) {

        mostrarNotificacao("As senhas não coincidem!", true);

        return;
    }


    const botao = document.querySelector(".btn-cadastrar");

    botao.disabled = true;
    botao.textContent = "Cadastrando...";

    try {

        // Buscar usuários cadastrados

        const usuarios = carregarUsuarios();


        // Verificar usuário duplicado

        const usuarioExiste = usuarios.some(
            item => item.usuario.toLowerCase() === usuario.toLowerCase()
        );

        if (usuarioExiste) {

            mostrarNotificacao(
                "Esse nome de usuário já está cadastrado!",
                true
            );

            return;
        }


        // Verificar e-mail duplicado

        const emailExiste = usuarios.some(
            item => item.email.toLowerCase() === email
        );

        if (emailExiste) {

            mostrarNotificacao(
                "Esse e-mail já está cadastrado!",
                true
            );

            return;
        }


        // Gerar hash em vez de salvar a senha original

        const credencial = await gerarHashSenha(senha);


        // Criar novo usuário

        const novoUsuario = {

            id: crypto.randomUUID(),

            usuario: usuario,

            email: email,

            credencial: credencial,

            dataCadastro: new Date().toISOString()
        };


        // Adicionar usuário

        usuarios.push(novoUsuario);


        // Salvar no navegador

        localStorage.setItem(
            CHAVE_USUARIOS,
            JSON.stringify(usuarios)
        );


        // Exibir mensagem de sucesso

        mostrarNotificacao(
            "Conta criada com sucesso!"
        );


        // Limpar formulário

        formCadastro.reset();

        verificarConfirmacao();

        atualizarForcaSenha();

    } catch (erro) {

        console.error(erro);

        mostrarNotificacao(
            "Não foi possível realizar o cadastro!",
            true
        );

    } finally {

        botao.disabled = false;

        botao.innerHTML = `
            Criar minha conta
            <i class="fa-solid fa-arrow-right"></i>
        `;
    }
});


// ==========================================
// NOTIFICAÇÕES PERSONALIZADAS
// ==========================================

function mostrarNotificacao(mensagem, erro = false) {

    const container = document.getElementById("notificacoes");

    const notificacao = document.createElement("div");

    notificacao.className = erro
        ? "notificacao erro"
        : "notificacao";

    const icone = document.createElement("i");

    icone.className = erro
        ? "fa-solid fa-circle-xmark"
        : "fa-solid fa-circle-check";

    const texto = document.createElement("span");

    texto.textContent = mensagem;

    notificacao.appendChild(icone);

    notificacao.appendChild(texto);

    container.appendChild(notificacao);

    setTimeout(() => {
        notificacao.remove();
    }, 4000);
}
