
require("dotenv").config();

const express = require("express");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const MySQLStore = require("express-mysql-session")(session);
const { rateLimit } = require("express-rate-limit");
const path = require("path");
const crypto = require("crypto");

const banco = require("./banco");

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const ORIGIN = process.env.APP_ORIGIN;

if (!ORIGIN || !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32) {

    throw new Error("Configure APP_ORIGIN e SESSION_SECRET no .env");
}

app.disable("x-powered-by");

app.use(express.json({ limit: "10kb" }));


// ==========================================
// CONFIGURAÇÃO DAS SESSÕES
// ==========================================

const sessionStore = new MySQLStore({

    expiration: 1000 * 60 * 60 * 8,

    createDatabaseTable: true,

    schema: {
        tableName: "stockwatch_web_sessions",

        columnNames: {
            session_id: "session_id",
            expires: "expires",
            data: "data"
        }
    }

}, banco);

app.use(session({

    name: "stockwatch.sid",

    secret: process.env.SESSION_SECRET,

    store: sessionStore,

    resave: false,

    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: ORIGIN.startsWith("https://"),
        maxAge: 1000 * 60 * 60 * 8
    }

}));


// ==========================================
// PROTEÇÃO DAS REQUISIÇÕES
// ==========================================

app.use("/api", (req, res, next) => {

    res.set("Cache-Control", "no-store");

    if (req.method === "POST") {

        if (req.get("origin") !== ORIGIN) {

            return res.status(403).json({
                mensagem: "Origem da requisição não permitida."
            });
        }

        if (!req.is("application/json")) {

            return res.status(415).json({
                mensagem: "Formato de requisição inválido."
            });
        }
    }

    next();
});


// Limitar tentativas de login e cadastro

const limiteLogin = rateLimit({

    windowMs: 15 * 60 * 1000,

    max: 20,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        mensagem: "Muitas tentativas. Tente novamente mais tarde."
    }

});

const limiteCadastro = rateLimit({

    windowMs: 15 * 60 * 1000,

    max: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        mensagem: "Limite de cadastros atingido. Tente mais tarde."
    }

});


// ==========================================
// VALIDAÇÕES
// ==========================================

function validarUsuario(usuario) {

    return (
        typeof usuario === "string" &&
        /^[a-zA-Z0-9]{4,30}$/.test(usuario) &&
        !/^[0-9]+$/.test(usuario)
    );
}

function validarEmail(email) {

    return (
        typeof email === "string" &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    );
}

function validarSenha(senha) {

    return (
        typeof senha === "string" &&
        senha.length >= 8 &&
        Buffer.byteLength(senha, "utf8") <= 72 &&
        /[A-Z]/.test(senha) &&
        /[a-z]/.test(senha) &&
        /[0-9]/.test(senha) &&
        /[^a-zA-Z0-9\s]/.test(senha)
    );
}


// ==========================================
// API DE CADASTRO
// ==========================================

app.post("/api/cadastro", limiteCadastro, async (req, res) => {

    try {

        const {
            usuario,
            email,
            senha
        } = req.body || {};

        const usuarioNormalizado =
            typeof usuario === "string" ? usuario.trim() : "";

        const emailNormalizado =
            typeof email === "string"
                ? email.trim().toLowerCase()
                : "";


        // Validar os dados recebidos

        if (!validarUsuario(usuarioNormalizado)) {

            return res.status(400).json({
                mensagem: "Nome de usuário inválido."
            });
        }

        if (!validarEmail(emailNormalizado)) {

            return res.status(400).json({
                mensagem: "E-mail inválido."
            });
        }

        if (!validarSenha(senha)) {

            return res.status(400).json({
                mensagem: "A senha não atende aos requisitos ou excede 72 bytes."
            });
        }


        // Gerar o hash da senha

        const senhaHash = await bcrypt.hash(senha, 12);


        // Gerar ID aleatório

        const id = crypto.randomUUID();


        // Inserir no banco de dados

        await banco.execute(

            `INSERT INTO usuarios_web
            (id, usuario, email, senha)
            VALUES (?, ?, ?, ?)`,

            [
                id,
                usuarioNormalizado,
                emailNormalizado,
                senhaHash
            ]

        );

        return res.status(201).json({

            mensagem: "Usuário cadastrado com sucesso!"

        });

    } catch (erro) {

        if (erro.code === "ER_DUP_ENTRY") {

            return res.status(409).json({
                mensagem: "Usuário ou e-mail já cadastrado."
            });
        }

        console.error("Erro no cadastro:", erro.code || erro.name);

        return res.status(500).json({

            mensagem: "Erro ao cadastrar usuário."

        });
    }
});


// ==========================================
// API DE LOGIN
// ==========================================

// Hash utilizado quando o usuário não existe.
let hashVerificacao;

app.post("/api/login", limiteLogin, async (req, res) => {

    try {

        const { login, senha } = req.body || {};

        if (
            typeof login !== "string" ||
            typeof senha !== "string" ||
            !login.trim() ||
            !senha ||
            login.length > 254 ||
            Buffer.byteLength(senha, "utf8") > 72
        ) {

            return res.status(400).json({

                mensagem: "Informe credenciais válidas."

            });
        }


        // Buscar pelo usuário ou pelo e-mail

        const [usuarios] = await banco.execute(

            `SELECT id, usuario, email, senha
             FROM usuarios_web
             WHERE usuario = ? OR email = ?
             LIMIT 1`,

            [login.trim(), login.trim().toLowerCase()]

        );

        const usuario = usuarios[0];


        // Verificar a senha

        const senhaCorreta = await bcrypt.compare(

            senha,

            usuario ? usuario.senha : hashVerificacao

        );

        if (!usuario || !senhaCorreta) {

            return res.status(401).json({

                mensagem: "Usuário ou senha incorretos."

            });
        }


        // Regenerar a sessão após autenticação

        await new Promise((resolve, reject) => {

            req.session.regenerate(erro => {

                if (erro) reject(erro);
                else resolve();

            });

        });


        // Salvar o usuário autenticado na sessão

        req.session.usuario = {

            id: usuario.id,

            nome: usuario.usuario,

            email: usuario.email

        };

        await new Promise((resolve, reject) => {

            req.session.save(erro => {

                if (erro) reject(erro);
                else resolve();

            });

        });

        return res.json({

            mensagem: "Login realizado com sucesso!",

            usuario: req.session.usuario

        });

    } catch (erro) {

        console.error("Erro no login:", erro.code || erro.name);

        return res.status(500).json({

            mensagem: "Erro interno no servidor."

        });
    }
});


// ==========================================
// CONSULTAR USUÁRIO AUTENTICADO
// ==========================================

app.get("/api/usuario", (req, res) => {

    if (!req.session.usuario) {

        return res.status(401).json({

            mensagem: "Usuário não autenticado."

        });
    }

    return res.json(req.session.usuario);
});


// ==========================================
// LOGOUT
// ==========================================

app.post("/api/logout", (req, res) => {

    req.session.destroy(erro => {

        if (erro) {

            return res.status(500).json({

                mensagem: "Não foi possível encerrar a sessão."

            });
        }

        res.clearCookie("stockwatch.sid", {

            path: "/",

            httpOnly: true,

            sameSite: "lax",

            secure: ORIGIN.startsWith("https://")

        });

        return res.json({

            mensagem: "Sessão encerrada com sucesso!"

        });

    });
});


// ==========================================
// PROTEGER O DASHBOARD
// ==========================================

function verificarAutenticacao(req, res, next) {

    res.set("Cache-Control", "no-store");

    if (!req.session.usuario) {

        return res.redirect("/login.html");

    }

    next();
}


// ==========================================
// ROTAS DAS PÁGINAS
// ==========================================

app.get("/", (req, res) => {

    if (req.session.usuario) {

        return res.redirect("/dashboard/");

    }

    return res.redirect("/login.html");
});

app.get("/index.html", verificarAutenticacao, (req, res) => {

    res.redirect("/dashboard/");

});


// Dashboard protegido

app.use(

    "/dashboard",

    verificarAutenticacao,

    express.static(path.join(__dirname, "dashboard"))

);


// Páginas públicas: login e cadastro

app.use(express.static(path.join(__dirname, "public")));


// ==========================================
// TRATAMENTO DE ERROS
// ==========================================

app.use((erro, req, res, next) => {

    console.error("Erro:", erro.code || erro.name);

    if (res.headersSent) {
        return next(erro);
    }

    return res.status(erro.status === 400 ? 400 : 500).json({

        mensagem: "Não foi possível processar a requisição."

    });
});


// ==========================================
// INICIAR SERVIDOR
// ==========================================

async function iniciarServidor() {

    try {

        await banco.query("SELECT 1");

        await sessionStore.onReady();

        hashVerificacao = await bcrypt.hash(

            crypto.randomBytes(32).toString("hex"),

            12

        );

        console.log("Banco de dados conectado!");

        app.listen(PORT, "127.0.0.1", () => {

            console.log(`Servidor iniciado em http://localhost:${PORT}`);

        });

    } catch (erro) {

        console.error("Erro ao iniciar:", erro.code || erro.message);

        process.exit(1);

    }
}

iniciarServidor();
