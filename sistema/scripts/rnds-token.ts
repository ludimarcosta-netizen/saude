import "./env";
import { lerCredencial, obterToken } from "../src/lib/integracoes/rnds/autenticacao";

obterToken("homologacao", lerCredencial())
  .then((t) => console.log(`RNDS homologação: autenticado; token válido por ${Math.round((t.expiraEm - Date.now()) / 60000)} min`))
  .catch((e: Error) => { console.error(e.message); process.exit(1); });
