#!/usr/bin/env node
/*
 * Genera festivos-andalucia.js a partir del dataset abierto de la Junta de Andalucía.
 *
 *   node actualizar-festivos.js                 -> descarga https://datos.juntadeandalucia.es/api/v0/work-calendar/all?format=json
 *   node actualizar-festivos.js dataset.json    -> usa un archivo ya descargado
 *   node actualizar-festivos.js dataset.json salida.js
 *
 * La app carga ese archivo junto a index.html, así no depende de la red ni de CORS.
 * Vuelve a ejecutarlo cuando la Junta publique un año nuevo y sube el resultado.
 */
const fs = require('fs'), path = require('path');
const URL_ALL = 'https://datos.juntadeandalucia.es/api/v0/work-calendar/all?format=json';

const iso = v => {
  const t = String(v == null ? '' : v).trim();
  let m = t.match(/^(\d{4})(\d{2})(\d{2})$/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return null;
};

(async () => {
  const inFile = process.argv[2];
  const def = fs.existsSync(path.join(__dirname, '..', 'www')) ? path.join(__dirname, '..', 'www') : __dirname;
  const out = process.argv[3] || path.join(def, 'festivos-andalucia.js');

  let raw;
  if (inFile && fs.existsSync(inFile)) raw = fs.readFileSync(inFile, 'utf8');
  else {
    const r = await fetch(URL_ALL);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    raw = await r.text();
  }
  const recs = [];
  (function walk(n) {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === 'object') { if ('date' in n || 'dateformat' in n) recs.push(n); else Object.values(n).forEach(walk); }
  })(JSON.parse(raw));

  const laboral = {}, locales = {};
  recs.forEach(r => {
    const f = iso(r.date) || iso(r.dateformat);
    if (!f) return;
    const tipo = String(r.type || '').toUpperCase();
    if (tipo === 'LABORAL') {
      const y = f.slice(0, 4);
      (laboral[y] = laboral[y] || []);
      if (!laboral[y].some(x => x[0] === f)) laboral[y].push([f, String(r.description || '')]);
    } else if (tipo === 'LOCAL' && r.province && r.municipality) {
      const p = (locales[r.province] = locales[r.province] || {});
      const a = (p[r.municipality] = p[r.municipality] || []);
      if (a.indexOf(f) < 0) a.push(f);
    }
  });
  Object.keys(laboral).forEach(y => laboral[y].sort());
  Object.keys(locales).forEach(p => Object.keys(locales[p]).forEach(m => locales[p][m].sort()));

  const data = { generado: new Date().toISOString().slice(0, 10), fuente: 'Datos abiertos de la Junta de Andalucía (work-calendar)', laboral, locales };
  fs.writeFileSync(out, 'window.BH_FEST = ' + JSON.stringify(data) + ';\n');
  const nMun = Object.values(locales).reduce((a, p) => a + Object.keys(p).length, 0);
  console.log('Escrito', out, '·', Object.keys(laboral).length, 'años,', nMun, 'municipios,', (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
