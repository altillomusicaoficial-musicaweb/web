/* Métrica en castellano para las apps de AltilloLAB: sílabas de un verso (con sinalefa y ajuste por la última palabra)
   y rima asonante. Es una ayuda de oído, no un tratado: al cantar se estira y se encoge lo que haga falta. */
(function(){
const FUERTE = 'aeoáéó', TILDE = 'áéíóú', VOCAL = 'aeiouáéíóúü';
const sinTilde = v => ({'á':'a','é':'e','í':'i','ó':'o','ú':'u','ü':'u'}[v] || v);
function limpiar(p){ return p.toLowerCase().replace(/[^a-záéíóúüñ]/g, ''); }
// núcleos vocálicos de una palabra, uno por sílaba
function nucleos(p){
  p = limpiar(p).replace(/qu([eiéí])/g, 'q$1').replace(/gu([eiéí])/g, 'g$1').replace(/y$/, 'i').replace(/y(?![aeiouáéíóú])/g, 'i');
  const out = []; let g = '';
  for(const ch of p){
    if(VOCAL.includes(ch)){
      if(g){
        const a = g[g.length - 1];
        const hiato = (FUERTE.includes(a) && FUERTE.includes(ch)) || 'íú'.includes(a) || 'íú'.includes(ch) && FUERTE.includes(a) || (a === ch && !'iu'.includes(a) ? true : false);
        if(hiato){ out.push(g); g = ch; } else g += ch;
      } else g = ch;
    } else if(g){ out.push(g); g = ''; }
  }
  if(g) out.push(g);
  return out;
}
// posición de la sílaba tónica contando desde el final (1 = aguda, 2 = llana, 3 = esdrújula)
function tonica(p){
  const l = limpiar(p), n = nucleos(p);
  if(n.length <= 1) return 1;
  for(let k = n.length - 1; k >= 0; k--) if([...n[k]].some(c => TILDE.includes(c))) return n.length - k;
  return /[aeiouns]$/.test(l) && !/[^aeiou]y$/.test(l) ? 2 : 1;
}
function palabras(verso){ return verso.replace(/\[[^\]]*\]/g, ' ').split(/[\s—–-]+/).map(limpiar).filter(Boolean); }
function silabas(verso){
  const ps = palabras(verso); if(!ps.length) return 0;
  let n = 0;
  ps.forEach((p, i) => {
    n += Math.max(1, nucleos(p).length);
    const sig = ps[i + 1];
    if(sig && /[aeiouáéíóúy]$/.test(p) && (/^h?[aeiouáéíóú]/.test(sig) || sig === 'y')) n--;
  });
  const t = tonica(ps[ps.length - 1]);
  return Math.max(1, n + (t === 1 ? 1 : t === 3 ? -1 : 0));
}
function vocalDe(nuc){ const f = [...nuc].find(c => FUERTE.includes(c) || TILDE.includes(c)); return sinTilde(f || nuc[nuc.length - 1]); }
// rima asonante: vocales desde la tónica de la última palabra («a-o», «é»…)
function rima(verso){
  const ps = palabras(verso); if(!ps.length) return '';
  const u = ps[ps.length - 1], n = nucleos(u); if(!n.length) return '';
  const t = Math.min(tonica(u), n.length);
  let cola = n.slice(n.length - t).map(vocalDe);
  if(cola.length === 3) cola = [cola[0], cola[2]];
  return cola.join('-');
}
window.LabMetrica = {silabas, rima, nucleos, tonica};
})();
