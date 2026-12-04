/**
 * ocultos-lista.mjs — regra de UI da lista de posts ocultos (/ocultos).
 *
 * 04/12/2026 — defeito medido por print de produção: o painel mostrou o post
 * "O gargalo que não era a máquina" DUAS vezes, com capa, título e data
 * idênticos. Bug reprodutivo na página, não no conteúdo.
 *
 * Duas causas, ambas endereçadas aqui ou em src/pages/ocultos.astro:
 *
 * 1. A lista é populada por `loadList()`, que não tinha trava de
 *    concorrência nem token de geração. O init (sessão restaurada do
 *    sessionStorage) chama `loadList()` e o clique em "Entrar" chama outra.
 *    Duas chamadas sobrepostas fazem `list.innerHTML = ''` na segunda, mas as
 *    DUAS respostas do fetch chegam depois e cada uma appenda um card —
 *    resultado: dois cards idênticos do mesmo post. `eliminarDefasadas()`
 *    é a defesa: só a última chamada renderiza.
 *
 * 2. PT e EN do mesmo post são o mesmo item de fila (a API publica o par num
 *    commit atômico), então entradas com o mesmo slug viram UM card. Antes o
 *    agrupamento vivia inline no .astro e ninguém conseguia testá-lo.
 */

/**
 * Reduz a resposta da API em uma lista de cards — um por slug.
 * @param {Array<object>} posts entradas cruas de /api/ocultos
 * @returns {Array<{slug:string, langs:string[], title:string, paths:string[]}>}
 */
export function agruparParaCards(posts) {
  const grupos = new Map();
  const ordem = [];
  for (const p of posts || []) {
    const base = p && p.slug ? p.slug : '';
    if (!base) continue;
    if (!grupos.has(base)) {
      grupos.set(base, []);
      ordem.push(base);
    }
    grupos.get(base).push(p);
  }
  return ordem.map((slug) => {
    const grupo = grupos.get(slug);
    const primario =
      grupo.find((g) => g && g.lang && g.lang !== 'en') || grupo[0] || {};
    // Espalha o primário: o card continua recebendo path/cover/content/date
    // que ele já usava, e `langs` passa a ser a lista do grupo (PT+EN).
    return {
      ...primario,
      slug,
      langs: grupo.map((g) => (g && g.lang) || 'pt'),
      paths: grupo.map((g) => g && g.path).filter(Boolean),
    };
  });
}

/**
 * Trava de resposta defasada para `loadList()`.
 *
 * Uso na página:
 *   const cancela = criarEliminaDefasadas();
 *   const meu = cancela.marcar();
 *   const r = await api('/api/ocultos');
 *   if (!cancela.vigente(meu)) return;   // outra chamada venceu
 *
 * @returns {{marcar: function(): number, vigente: function(number): boolean}}
 */
export function criarEliminaDefasadas() {
  let atual = 0;
  return {
    marcar() {
      atual += 1;
      return atual;
    },
    vigente(token) {
      return token === atual;
    },
  };
}