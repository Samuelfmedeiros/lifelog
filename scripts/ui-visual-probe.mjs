/**
 * Probe de UI (worker ui, rodada 3) — mede contraste real e tratamento visual
 * dos itens da navbar no build estático, SEM subir servidor (abre o HTML do
 * dist via file://). Evidência para os 2 gaps da rodada:
 *
 *   1. contraste do texto secundário "Dev · Projetos · Estudos · Descobertas"
 *   2. inconsistência de componentes na navbar (Portfólio = pílula roxa,
 *      demais itens = texto simples)
 *
 * Uso: node scripts/ui-visual-probe.mjs [larguraMobile] [caminhoHtml]
 * Saída: JSON em stdout (guardar como evidência).
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const width = Number(process.argv[2] || 390);
const htmlPath = resolve(process.argv[3] || resolve(here, '..', 'dist', 'index.html'));

/* ── WCAG 2.x: contraste a partir de cores computadas ── */
function parseColor(value) {
  const m = String(value).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
  const [r, g, b] = parts;
  const a = parts.length > 3 ? parts[3] : 1;
  return { r, g, b, a };
}
function lin(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function luminance({ r, g, b }) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
/** compõe fg (com alfa) sobre bg opaco */
function composite(fg, bg) {
  const a = fg.a ?? 1;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}
function contrast(fgRaw, bgRaw, opacityChain = 1) {
  const bg = { ...bgRaw, a: 1 };
  let fg = fgRaw;
  // opacidade do elemento + dos ancestrais reduz o alfa efetivo da cor
  const fgA = (fg.a ?? 1) * opacityChain;
  const fgc = composite({ ...fg, a: fgA }, bg);
  const l1 = Math.max(luminance(fgc), luminance(bg));
  const l2 = Math.min(luminance(fgc), luminance(bg));
  return {
    ratio: Number(((l1 + 0.05) / (l2 + 0.05)).toFixed(2)),
    fg: fgc,
    bg,
    fgAlpha: Number(fgA.toFixed(3)),
  };
}

/* file:// + <link href="/_astro/....css"> = CSS NÃO carrega. Em file: não há
   authority/origem, então um caminho absoluto "/x" resolve para file:///x
   (raiz doFilesystem) — e getComputedStyle devolve o default do browser
   (rgb(0,0,0)), deixando a medição de contraste CEGA (ratio 1.0 — medido
   05/12/2026). <base href> NÃO cura: base só afeta URLs relativas.
   A cura é reescrever os caminhos absolutos do Astro para relativos
   (href/src="/x" -> "./x" e url(/x) -> url(./x)); aí tudo resolve no dist. */
const html = readFileSync(htmlPath, 'utf8');
const dirDist = dirname(htmlPath);
const patchedHtml = html
  .replace(/(href|src)="\//g, '$1="./')
  .replace(/url\(\//g, 'url(./')
  .replace(/url\('\//g, "url('./");
const htmlFile = resolve(dirDist, '__probe-relative.html');
writeFileSync(htmlFile, patchedHtml);

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width, height: 800 } });
await page.goto('file://' + htmlFile, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);

/* cor de fundo “real” do hero: body backgroundColor + 1º stop do bg-gradient */
const backdrop = await page.evaluate(() => {
  const body = getComputedStyle(document.body);
  const bgImg = body.backgroundImage || '';
  const stops = [...bgImg.matchAll(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/gi)].map((m) => m[0]);
  return { backgroundColor: body.backgroundColor, gradientStops: stops.slice(0, 4) };
});
const bodyBg = parseColor(backdrop.backgroundColor) || { r: 10, g: 10, b: 15, a: 1 };

const probes = await page.evaluate(
  ({ width }) => {
    const effOpacity = (el) => {
      let o = 1;
      let node = el;
      while (node && node.nodeType === 1) {
        o *= parseFloat(getComputedStyle(node).opacity || '1');
        node = node.parentElement;
      }
      return o;
    };
    // tagline “Dev · Projetos · Estudos · Descobertas” (e o espelho EN)
    const tagline = [...document.querySelectorAll('p')].find((p) =>
      /Dev · Projetos|Dev · Projects/.test(p.textContent || ''),
    );
    const navItems = [...document.querySelectorAll('.navbar-links a.navbar-link')].map((a) => {
      const cs = getComputedStyle(a);
      const rect = a.getBoundingClientRect();
      return {
        text: (a.textContent || '').trim(),
        classes: a.className,
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderTopColor,
        borderWidth: cs.borderTopWidth,
        borderRadius: cs.borderTopLeftRadius,
        padding: cs.padding,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        visible: rect.width > 0 && rect.height > 0,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
    return {
      width,
      tagline: tagline
        ? {
            text: (tagline.textContent || '').trim(),
            color: getComputedStyle(tagline).color,
            fontSize: getComputedStyle(tagline).fontSize,
            opacity: effOpacity(tagline),
          }
        : null,
      navItems,
      navbarHasHorizontalScroll: (() => {
        const nav = document.querySelector('.navbar-inner');
        if (!nav) return null;
        return nav.scrollWidth > nav.clientWidth + 1;
      })(),
      docHasHorizontalScroll:
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    };
  },
  { width },
);

const out = {
  width,
  backdrop,
  tagline: probes.tagline
    ? {
        ...probes.tagline,
        contrastOnBodyBg: contrast(parseColor(probes.tagline.color), bodyBg, probes.tagline.opacity),
      }
    : null,
  navItems: probes.navItems,
  navbarHasHorizontalScroll: probes.navbarHasHorizontalScroll,
  docHasHorizontalScroll: probes.docHasHorizontalScroll,
};
console.log(JSON.stringify(out, null, 2));
await browser.close();
try { rmSync(htmlFile, { force: true }); } catch { /* probe descartável */ }