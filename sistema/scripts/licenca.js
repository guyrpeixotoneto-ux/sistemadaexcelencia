// Cria (ou renova o código de) uma licença pela linha de comando.
// Uso: npm run licenca -- email@cliente.com "Nome" "Empresa" [AAAA-MM-DD]
// Mostra o código de ativação uma vez só: mande ao cliente com o link do portal.
import { criaSchema, pool } from "../db.js";
import { criaLicenca } from "../servidor.js";

const [email, nome = "", empresa = "", validade = null] = process.argv.slice(2);
if (!email) {
  console.error('Uso: npm run licenca -- email@cliente.com "Nome" "Empresa" [AAAA-MM-DD]');
  process.exit(1);
}
await criaSchema();
const l = await criaLicenca({ email, nome, empresa, validade });
console.log(`Licença ${l.id} · ${l.email}\nCódigo de ativação: ${l.codigo} (vale 14 dias)`);
await pool.end();
