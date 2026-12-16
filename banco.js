
require("dotenv").config();

const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");

const pool = mysql.createPool({

    host: process.env.DB_HOST,

    port: Number(process.env.DB_PORT),

    user: process.env.DB_USER,

    password: process.env.DB_PASSWORD,

    database: process.env.DB_NAME,

    waitForConnections: true,

    connectionLimit: 5,

    ssl: {
        ca: fs.readFileSync(
            path.resolve(__dirname, process.env.DB_CA)
        ),

        rejectUnauthorized: true,

        verifyIdentity: true
    }

});

module.exports = pool;
