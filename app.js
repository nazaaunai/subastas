/* Subastas BOE — app del móvil.
   Lee datos/subastas.json (lo genera el motor: python -m motor demo|actualizar)
   y datos/provincias.json (es-atlas, IGN, licencia MIT). Todo lo del usuario
   (favoritas, notas, cálculos, búsquedas) se guarda sólo en este navegador. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (x, d = 0) => {
  if (x == null || isNaN(x)) return '—';
  const [e, f] = Math.abs(x).toFixed(d).split('.');
  return (x < 0 ? '-' : '') + e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (f ? ',' + f : '');
};
const eur = (x, d = 0) => x == null ? '—' : num(x, d) + ' €';
const kEur = x => x == null ? '?' : x >= 999500 ? num(x / 1e6, 1).replace(/,0$/, '') + ' M€' : x >= 999.5 ? Math.round(x / 1000) + 'k €' : Math.round(x) + ' €';
/* Número escrito a la española: «70.000» son setenta mil, «2,5» y «2.5» son dos y medio */
const aNum = t => {
  if (typeof t === 'number') return t;
  let x = String(t ?? '').replace(/[\s€%]/g, '');
  if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
  return x === '' ? NaN : Number(x);
};
const enCampo = x => x == null || x === '' ? '' : num(+x, +x % 1 ? 2 : 0);
const slug = uid => 'f-' + uid.toLowerCase().replace(/\|/g, '-');
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = iso => { if (!iso) return '—'; const d = new Date(iso); return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dia = iso => { if (!iso) return '—'; const [a, m, d] = iso.slice(0, 10).split('-'); return `${+d} ${MESES[+m - 1]}`; };
const quedan = iso => {
  if (!iso) return { txt: '—', h: Infinity };
  const h = (new Date(iso) - Date.now()) / 36e5;
  if (h <= 0) return { txt: 'Cerrada', h };
  return { txt: h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} días`, h };
};
const toast = (t, ms = 2200) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
/* Copiar: el portapapeles moderno sólo funciona en https o localhost. Desde http://IP-del-equipo (iPhone
   en casa) se usa el método antiguo y, si tampoco va, se enseña el texto para copiarlo a mano. */
function copiarAntiguo(texto) {
  const t = document.createElement('textarea');
  t.value = texto; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(t); t.focus(); t.select(); t.setSelectionRange(0, texto.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  t.remove(); return ok;
}
function hojaCopiar(texto) {
  const h = document.createElement('div');
  h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-label', 'Texto para copiar');
  h.innerHTML = `<div><h3 style="font-size:20px;margin-bottom:8px">Cópialo a mano</h3><p class="nota-peq">Este navegador no deja copiar automáticamente. Mantén pulsado el texto, elige «Seleccionar todo» y «Copiar».</p><textarea readonly></textarea><button class="boton prim ancho" style="margin-top:10px">Cerrar</button></div>`;
  $('textarea', h).value = texto;
  h.addEventListener('click', e => { if (e.target === h || e.target.closest('button')) h.remove(); });
  document.body.appendChild(h); $('textarea', h).focus(); $('textarea', h).select();
}
const copiar = async (texto, ok = 'Copiado') => {
  try { if (!navigator.clipboard || !window.isSecureContext) throw 0; await navigator.clipboard.writeText(texto); toast(ok); }
  catch { if (copiarAntiguo(texto)) toast(ok); else hojaCopiar(texto); }
};

/* ---------- estado del usuario ---------- */
// El estado viene de este navegador o de una copia cargada a mano: se limpia todo lo que no tenga la forma esperada,
// para que un dato raro no deje la app sin arrancar
const esObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
const soloTextos = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [];
const mapaValido = (o, ok) => Object.fromEntries(Object.entries(esObj(o) ? o : {}).filter(([k, v]) => typeof k === 'string' && ok(v)));
function saneaFiltro(f) {
  f = esObj(f) ? f : {};
  const num = x => (typeof x === 'number' && isFinite(x) && x > 0 ? x : 0), txt = (x, ok) => (typeof x === 'string' && (!ok || ok.includes(x)) ? x : '');
  return { q: txt(f.q), provs: soloTextos(f.provs), tipos: soloTextos(f.tipos), clases: soloTextos(f.clases), procesos: soloTextos(f.procesos), organismos: soloTextos(f.organismos),
    max: num(f.max), min: num(f.min), m2min: num(f.m2min), m2max: num(f.m2max),
    pujas: txt(f.pujas, ['sin', 'con', 'secretas']), derecho: txt(f.derecho, ['pleno', 'parte', 'usufructo']), fuente: txt(f.fuente, ['procu', 'boe']),
    sinOcupantes: f.sinOcupantes === true, semana: f.semana === true, abiertas: f.abiertas === true, cerradas: f.cerradas === true,
    nuevas: f.nuevas === true, sinVer: f.sinVer === true,
    orden: txt(f.orden, ['fin', 'nuevas', 'barata', 'cara', 'rebaja', 'm2', 'riesgo', 'rentab']) || 'fin' };
}
function saneaFin(h) {
  h = esObj(h) ? h : {};
  const n = (x, min, max, def) => typeof x === 'number' && isFinite(x) && x >= min && x <= max ? x : def;
  return { pct: n(h.pct, 0, 100, 0), int: n(h.int, 0, 30, 3), anios: n(h.anios, 1, 40, 25), cuota: n(h.cuota, 0, 100000, 0) };
}
function sanear(d) {
  d = esObj(d) ? d : {};
  return {
    ...d,
    favs: soloTextos(d.favs), notas: mapaValido(d.notas, v => typeof v === 'string'), calc: mapaValido(d.calc, esObj),
    // los marcados de «Cómo seguir»: una lista de números (antes se descartaban al cargar por no ser un objeto)
    checks: Object.fromEntries(Object.entries(esObj(d.checks) ? d.checks : {}).map(([k, v]) => [k, Array.isArray(v)
      ? [...new Set(v.filter(i => Number.isInteger(i) && i >= 0 && i < 30))] : esObj(v) ? Object.keys(v).filter(i => v[i] === true).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < 30) : []])
      .filter(([, v]) => v.length)),
    fases: mapaValido(d.fases, v => esObj(v) && typeof v.fase === 'string'),
    visitas: mapaValido(d.visitas, esObj), instant: mapaValido(d.instant, esObj),
    irpf: ['comun', 'vasco', 'navarra'].includes(d.irpf) ? d.irpf : 'comun',  // dónde haces la renta (escala del ahorro)
    // precio probable de tus subastas mientras están abiertas, y cómo acabaron (ver pintarCierres)
    pp: mapaValido(d.pp, v => esObj(v) && [v.e25, v.e50, v.e75].every(Number.isFinite)),
    cierres: mapaValido(d.cierres, v => esObj(v) && typeof v.estado === 'string' && typeof v.titulo === 'string'),
    pujaVista: mapaValido(d.pujaVista, v => esObj(v) && Number.isFinite(v.e) && v.e >= 0 && v.e < 1e10 && typeof v.t === 'string' && !isNaN(Date.parse(v.t))), comparar: [...new Set(soloTextos(d.comparar))].slice(0, 3),
    busquedas: (Array.isArray(d.busquedas) ? d.busquedas : []).filter(b => esObj(b) && typeof b.nombre === 'string' && b.nombre)
      .map(b => ({ ...b, f: saneaFiltro(b.f), vistos: soloTextos(b.vistos) })),
    filtros: esObj(d.filtros) ? d.filtros : {}, vistos: Array.isArray(d.vistos) ? soloTextos(d.vistos) : null,
    // las fichas que has abierto (para marcar las nuevas que aún no has visto) y desde qué día se cuentan
    vistas: [...new Set(soloTextos(d.vistas))], vistasDesde: typeof d.vistasDesde === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.vistasDesde) ? d.vistasDesde : '',
    fin: saneaFin(d.fin),  // tu hipoteca para la lista (cuota máxima y rentabilidad)
    ntfy: typeof d.ntfy === 'string' && TEMA_NTFY.test(d.ntfy) ? d.ntfy : '',
    personas: (Array.isArray(d.personas) ? d.personas : []).filter(x => esObj(x) && typeof x.nombre === 'string' && x.nombre.trim()
      && typeof x.repo === 'string' && /^[\w-]+\/[\w.-]+$/.test(x.repo)).map(x => ({ nombre: x.nombre.trim().slice(0, 40), repo: x.repo })).slice(0, 10),
    personasT: typeof d.personasT === 'string' && !isNaN(Date.parse(d.personasT)) ? new Date(d.personasT).toISOString() : '',  // cuándo se cambió la lista
  };
}
const TEMA_NTFY = /^[\w-]{6,64}$/;
const CLAVE = 'subastas-boe:v1';
let S, F;
let GH = null;  // conexión con la copia en tu GitHub (ver «copia automática»); va aparte de S y no se exporta
function iniciarEstado(d) {
  if (!d || !Object.keys(d).length) { try { d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { d = null; } }
  S = sanear(d);
  F = saneaFiltro(S.filtros);
  leerGH();
  window.claude?.hot?.snapshot?.(() => S);
}
let avisadoSinGuardar = false;
const guardar = () => {
  try { localStorage.setItem(CLAVE, JSON.stringify(S)); }
  catch { if (!avisadoSinGuardar) { avisadoSinGuardar = true; toast('Este navegador no deja guardar datos: favoritas y notas se perderán al cerrar', 6000); } }
  programarCopia();
};

let D, LOTES = [], porUid = {}, PROV;
const RENTAB = {};  // uid → alquiler estimado (rentabDe)
const PRECIOS_LISTOS = {};  // cod_prov → precios (null si no hay) una vez cargados, para la lista
const PROV_NOMBRE = { '01': 'Araba/Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona', '09': 'Burgos', '10': 'Cáceres',
  '11': 'Cádiz', '12': 'Castellón', '13': 'Ciudad Real', '14': 'Córdoba', '15': 'A Coruña', '16': 'Cuenca', '17': 'Girona', '18': 'Granada', '19': 'Guadalajara', '20': 'Gipuzkoa',
  '21': 'Huelva', '22': 'Huesca', '23': 'Jaén', '24': 'León', '25': 'Lleida', '26': 'La Rioja', '27': 'Lugo', '28': 'Madrid', '29': 'Málaga', '30': 'Murcia',
  '31': 'Navarra', '32': 'Ourense', '33': 'Asturias', '34': 'Palencia', '35': 'Las Palmas', '36': 'Pontevedra', '37': 'Salamanca', '38': 'Santa Cruz de Tenerife', '39': 'Cantabria', '40': 'Segovia',
  '41': 'Sevilla', '42': 'Soria', '43': 'Tarragona', '44': 'Teruel', '45': 'Toledo', '46': 'Valencia', '47': 'Valladolid', '48': 'Bizkaia', '49': 'Zamora', '50': 'Zaragoza', '51': 'Ceuta', '52': 'Melilla' };

/* ---------- carga ---------- */
// Los datos cambian mientras la app está abierta (la lectura los guarda cada poco): siempre se piden al servidor
async function cargar(url, etiqueta, nuevo) {
  const r = await fetch(url, { cache: nuevo ? 'reload' : 'no-cache' });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  cargar.marca = r.headers.get('Last-Modified');
  const lector = r.body?.getReader();
  if (!lector) return r.json();
  let n = 0, trozos = [];
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    trozos.push(value); n += value.length;
    const pr = $('#progreso'); if (pr) pr.textContent = `Cargando ${etiqueta}… ${num(n / 1024)} KB`;
  }
  const buf = new Uint8Array(n); let o = 0;
  for (const t of trozos) { buf.set(t, o); o += t.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}

async function arrancar() {
  try {
    // Si justo se estaba guardando, llega a medias: se espera un momento y se pide otra vez al servidor
    D = await cargar('datos/subastas.json', 'subastas').catch(() => new Promise(r => setTimeout(r, 2000)).then(() => cargar('datos/subastas.json', 'subastas', true)));
    marcaDatos = cargar.marca;
    PROV = await cargar('datos/provincias.json', 'mapa');
  } catch (e) {
    $('#progreso').textContent = 'No se pudieron cargar los datos: ' + e.message;
    return;
  }
  LOTES = D.lotes;
  for (const k in RENTAB) delete RENTAB[k];  // datos nuevos: la rentabilidad se vuelve a estimar
  LOTES.forEach(l => porUid[l.uid] = l);
  // migración: antes la puja inicial se redondeaba y podía quedar por debajo del 70 %
  for (const [uid, c] of Object.entries(S.calc || {})) {
    const l = porUid[uid];
    if (l?.valor && c.puja === Math.round(l.valor * .7) && c.puja * 100 < l.valor * 70) c.puja = Math.ceil(l.valor * .7);
  }
  if (!S.vistos) { S.vistos = LOTES.map(l => l.uid); guardar(); }
  // las nuevas sin ver se cuentan desde hace 3 días la primera vez; las fichas que ya no están se olvidan
  const antes = S.vistas.length;
  S.vistas = S.vistas.filter(u => porUid[u]); ABIERTAS = new Set(S.vistas);
  if (!S.vistasDesde) { S.vistasDesde = diasAntesDatos(DIAS_NUEVA); guardar(); } else if (S.vistas.length !== antes) guardar();
  $('#cargando').remove();
  pintarLista(); pintarAvisos(); pintarGuardadas(); pintarInfo(); pintarAvisoNuevas();
  const nNov = novedades().length;
  if (nNov) setTimeout(() => toast(nNov === 1 ? 'Una de tus guardadas tiene novedades: míralo en «Guardadas»' : `${nNov} de tus guardadas tienen novedades: míralo en «Guardadas»`, 5000), 800);
  addEventListener('hashchange', rutear);
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#ficha').classList.contains('on') && !document.querySelector('.hoja, #visor-pdf')) volver(); });
  rutear();
  vigilarDatos();
  iniciarCopiaGH();
  addEventListener('claude:export', e => e.detail.setRows('#tarjetas', filtrados().map(l => ({
    Subasta: l.titulo, Lugar: [l.localidad, l.provincia].filter(Boolean).join(', '), 'Valor de subasta': eur(l.valor),
    'Depósito': eur(l.deposito), Cierra: fecha(l.fin), 'A favor': l.riesgos.cuenta.favor, Preocupa: l.riesgos.cuenta.preocupa,
    'Por comprobar': l.riesgos.cuenta.comprobar, Enlace: l.url }))));
}

/* Mientras la lectura sigue, el ordenador guarda datos nuevos cada poco: se avisa para recargar */
let marcaDatos = null;
function vigilarDatos() {
  if (!marcaDatos) return;  // sin fecha del fichero (p. ej. dentro de Claude) los datos no cambian: no se vigila
  const b = $('#nuevos');
  let callado = false;
  $('#nuevos-ver').onclick = () => location.reload();
  $('#nuevos-no').onclick = () => { b.classList.remove('on'); callado = true; };
  setInterval(async () => {
    if (document.hidden || callado || b.classList.contains('on')) return;
    try {
      const r = await fetch('datos/subastas.json', { method: 'HEAD', cache: 'no-cache' });
      const m = r.ok && r.headers.get('Last-Modified');
      if (m && m !== marcaDatos) b.classList.add('on');
    } catch { /* sin conexión: se prueba en la siguiente vuelta */ }
  }, 90000);
}

/* Cuándo se leyeron las fichas (no cuándo se exportaron) */
function fechaDatos() {
  const a = D.leido_desde || D.generado, b = D.leido_hasta || D.generado;
  return a?.slice(0, 10) === b?.slice(0, 10) ? `leídas el ${dia(b)}` : `leídas entre el ${dia(a)} y el ${dia(b)}`;
}
const cerrada = l => quedan(l.fin).h <= 0;
/* Cómo de fiable es la chincheta, en palabras normales */
const ubicacion = (l, defecto) => {
  const p = sinAcentos(l.precision_geo);
  if (!p) return esc(defecto);
  if (p.includes('parcela')) return 'la parcela exacta (Catastro)';
  if (p.includes('portal')) return 'el portal (CartoCiudad)';
  if (p.includes('calle') || p.includes('callejero')) return 'la calle, sin el número exacto (CartoCiudad)';
  if (p.includes('postal')) return 'aproximada: zona del código postal';
  return 'aproximada: centro del pueblo';
};

/* ---------- rutas ---------- */
const VISTAS = ['mapa', 'lista', 'mercado', 'avisos', 'guardadas', 'info', 'comparar'];
let vistaActual = 'mapa', hashPrevio = null, fichaConHistorial = false;
function rutear() {
  const h = location.hash.slice(1);
  const previo = hashPrevio; hashPrevio = h;
  if (h.startsWith('f-')) {
    const l = LOTES.find(x => slug(x.uid) === h);
    if (l) {
      // Si se llegó desde una vista de la app, «Volver» hace history.back() y no deja la ficha en el historial
      if (!previo?.startsWith('f-')) fichaConHistorial = previo !== null;
      return abrirFicha(l);
    }
    toast('Esa subasta ya no está en los datos: puede que haya cerrado o la hayan suspendido', 4500);
    history.replaceState(null, '', '#' + vistaActual); hashPrevio = vistaActual;
  }
  cerrarFicha();
  mostrar(VISTAS.includes(h) ? h : vistaActual);
}
function volver() {
  if (fichaConHistorial) { fichaConHistorial = false; history.back(); }
  else location.replace('#' + vistaActual);
}
function mostrar(v) {
  vistaActual = v;
  $$('.vista').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  $$('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  if (v === 'mapa') pintarMapa();
  if (v === 'guardadas') pintarGuardadas();
  if (v === 'avisos') pintarAvisos();
  if (v === 'mercado') pintarMercado();
  if (v === 'comparar') pintarComparar();
  pintarChipComparar();
}

/* ---------- filtros ---------- */
/* Igual que alertas.ocupada() en el motor */
const sinAcentos = t => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const ocupada = l => { const k = sinAcentos(l.posesion); return /ocupantes (con|sin) derecho|con ocupantes|\bocupad[ao]\b|arrendad|inquilin/.test(k) && !/sin ocupantes|desocupad|\blibre\b|vacia/.test(k); };
/* Valor de subasta; si el anuncio no lo trae, la puja mínima o la tasación (igual que alertas.precio_de) */
const precio = l => l.valor || l.puja_minima || l.tasacion || null;
const porPrecio = (x, y) => x == null ? (y == null ? 0 : 1) : y == null ? -1 : x - y;  // sin importe, al final
function pasaFiltro(l, f = F) {
  if (!f.cerradas && cerrada(l)) return false;
  if (f.provs?.length && !f.provs.includes(l.cod_prov)) return false;
  if (f.tipos?.length && !f.tipos.includes(l.tipo)) return false;
  if (f.max && !(precio(l) != null && precio(l) <= f.max)) return false;
  if (f.min && !(precio(l) != null && precio(l) >= f.min)) return false;
  if (f.m2min && !(l.m2 >= f.m2min)) return false;
  if (f.m2max && !(l.m2 != null && l.m2 <= f.m2max)) return false;
  if (f.pujas && estadoPujas(l) !== f.pujas) return false;
  if (f.derecho && !(DERECHOS[f.derecho] || []).includes(l.derecho || 'pleno')) return false;
  if (f.clases?.length && !f.clases.some(k => (QUIEN[k] || [])[1]?.includes(l.clase))) return false;
  if (f.abiertas && (!l.inicio || quedan(l.inicio).h > 0)) return false;  // sin inicio = aún no ha abierto
  if (f.sinOcupantes && ocupada(l)) return false;
  if (f.semana && !(quedan(l.fin).h > 0 && quedan(l.fin).h < 24 * 7)) return false;
  if (f.nuevas && !esNueva(l)) return false;
  if (f.sinVer && !sinVer(l)) return false;
  if (f.q) {
    const t = sinAcentos([l.titulo, l.direccion, l.localidad, l.provincia, l.descripcion, l.id].filter(Boolean).join(' ')).replace(/\s+/g, ' ');
    if (!t.includes(sinAcentos(f.q).replace(/\s+/g, ' ').trim())) return false;
  }
  return true;
}
const estadoPujas = l => l.pujas_publicas === false ? 'secretas' : l.con_pujas === 'alguna' ? 'con' : l.con_pujas === 'ninguna' ? 'sin' : null;
const DERECHOS = { pleno: ['pleno'], parte: ['parte'], usufructo: ['usufructo', 'nuda'] };
const QUIEN = { juzgado: ['Juzgados', ['judicial_apremio', 'judicial_voluntaria']], aeat: ['Hacienda (AEAT)', ['aeat']],
  admin: ['Otras administraciones', ['tributaria', 'administrativa']], concurso: ['Concursos', ['concursal']], notaria: ['Notarías', ['notarial']] };
// Rebaja del valor de subasta sobre la tasación (0,3 = un 30 % por debajo); sin los dos datos, null
const rebaja = l => l.tasacion && precio(l) && precio(l) < l.tasacion ? 1 - precio(l) / l.tasacion : null;
const eurM2 = l => precio(l) && l.m2 ? precio(l) / l.m2 : null;
/* Nuevas: las que la app vio por primera vez en los 3 días anteriores a los datos. Sin ver: las que han salido desde que se empezó a
   contar (S.vistasDesde) y cuya ficha aún no has abierto en este dispositivo */
const diaISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const haceDias = n => { const d = new Date(); d.setDate(d.getDate() - n); return diaISO(d); };
// el día de los datos (la última actualización del PC), no el de hoy
const diasAntesDatos = n => { const g = /^\d{4}-\d\d-\d\d/.test(D?.generado || '') ? new Date(D.generado.slice(0, 10) + 'T12:00:00') : new Date(); g.setDate(g.getDate() - n); return diaISO(g); };
let ABIERTAS = new Set();
const DIAS_NUEVA = 3;
const esNueva = l => !!l.primera_vez && l.primera_vez >= diasAntesDatos(DIAS_NUEVA);
const sinVer = l => !!l.primera_vez && !!S.vistasDesde && l.primera_vez >= S.vistasDesde && !ABIERTAS.has(l.uid) && !cerrada(l);
function marcarVista(uid) {
  if (ABIERTAS.has(uid)) return;
  ABIERTAS.add(uid); S.vistas = [...ABIERTAS]; guardar(); pintarAvisoNuevas();
  const art = $(`#tarjetas article[data-uid="${CSS.escape(uid)}"]`), l = porUid[uid];
  if (art && l) { art.classList.remove('sin-ver'); const e = $('.etq.nueva', art); if (e) e.outerHTML = nuevaTxt(l).trim() || ''; }
}
function nuevaTxt(l) {
  const nueva = esNueva(l), sv = sinVer(l);
  if (!nueva && !sv) return '';
  const d = l.primera_vez === haceDias(0) ? 'hoy' : l.primera_vez === haceDias(1) ? 'ayer' : `el ${diaLargo(l.primera_vez).replace(/ \d{4}$/, '')}`;
  return ` <span class="etq nueva${sv ? ' sv' : ''}" title="Apareció ${d}${sv ? ' y aún no has abierto su ficha' : ''}">${nueva ? 'Nueva' : 'Sin ver'}${nueva && sv ? ' · sin ver' : ''}</span>`;
}
// la marca de la pestaña Lista y la línea de arriba de la lista
function pintarAvisoNuevas() {  // con los filtros que tengas puestos (tus provincias, tus tipos…)
  const n = LOTES.filter(l => sinVer(l) && pasaFiltro(l, { ...F, sinVer: false }) && pasaCuota(l)).length;
  const a = $('nav.tabs a[data-v="lista"]');
  if (a) { a.classList.toggle('con-novedad', n > 0); a.setAttribute('aria-label', n ? `Lista: ${n === 1 ? 'una nueva sin ver' : n + ' nuevas sin ver'}` : 'Lista'); }
  const p = $('#n-nuevas');
  if (!p) return;
  p.hidden = !n && !F.sinVer;
  p.innerHTML = n ? `<b style="color:var(--rosa)">${n === 1 ? '1 subasta nueva sin ver' : n + ' subastas nuevas sin ver'}</b> · <button class="enlace" id="ver-nuevas">${F.sinVer ? 'ver todas' : 'verlas'}</button> · <button class="enlace" id="marcar-vistas">marcarlas como vistas</button>`
    : F.sinVer ? 'Ya has visto todas las nuevas. <button class="enlace" id="ver-nuevas">Ver todas</button>' : '';
}
document.addEventListener('click', e => {
  if (e.target.closest('#ver-nuevas')) { $('#f-sv')?.classList.toggle('on', !F.sinVer); cambiarFiltro({ sinVer: !F.sinVer }); pintarAvisoNuevas(); }
  else if (e.target.closest('#marcar-vistas')) {
    LOTES.filter(l => sinVer(l) && pasaFiltro(l, { ...F, sinVer: false }) && pasaCuota(l)).forEach(l => ABIERTAS.add(l.uid)); S.vistas = [...ABIERTAS]; guardar();
    pintarAvisoNuevas(); pintarLista(true); toast('Marcadas como vistas');
  }
});
const ORDEN = {
  fin: (a, b) => !a.fin ? (b.fin ? 1 : 0) : !b.fin ? -1 : a.fin.localeCompare(b.fin),  // sin fecha (próxima apertura), al final
  nuevas: (a, b) => (b.primera_vez || '').localeCompare(a.primera_vez || '') || ORDEN.fin(a, b),
  barata: (a, b) => porPrecio(precio(a), precio(b)),
  cara: (a, b) => porPrecio(precio(a) == null ? null : -precio(a), precio(b) == null ? null : -precio(b)),
  riesgo: (a, b) => (a.riesgos.cuenta.preocupa - b.riesgos.cuenta.preocupa) || (a.riesgos.cuenta.comprobar - b.riesgos.cuenta.comprobar),
  rebaja: (a, b) => porPrecio(rebaja(a) == null ? null : -rebaja(a), rebaja(b) == null ? null : -rebaja(b)),
  m2: (a, b) => porPrecio(eurM2(a), eurM2(b)),
  rentab: (a, b) => porPrecio(rentabDe(a)?.r == null ? null : -rentabDe(a).r, rentabDe(b)?.r == null ? null : -rentabDe(b).r),
};
/* La cuota máxima de Más filtros: con tu hipoteca, sobre pujaLista */
const pasaCuota = l => !(S.fin.cuota > 0 && S.fin.pct > 0) || (h => !h || h.cuota <= S.fin.cuota)(hipotecaLista(l));
const filtrados = () => LOTES.filter(l => pasaFiltro(l) && pasaCuota(l)).sort(ORDEN[F.orden] || ORDEN.fin);
let mostrados = 60; // la lista se pinta de 60 en 60: con toda España son cientos de tarjetas
function cambiarFiltro(cambio) {
  Object.assign(F, cambio); S.filtros = { ...F }; guardar(); mostrados = 60;
  pintarLista(true); if (mapa) pintarPines();
}

// Enlaces de la ficha a una de sus secciones (también los que se pintan después, como el de la calculadora)
document.addEventListener('click', e => {
  const a = e.target.closest('#ficha [data-ir]'), dest = a && document.getElementById(a.dataset.ir);
  if (!dest) return;
  e.preventDefault(); dest.scrollIntoView({ behavior: 'smooth' });
});
// Botones que copian un texto (nombre de archivo para la nota simple, mensajes ya escritos)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copiar]');
  if (b) { e.preventDefault(); copiar(b.dataset.copiar, b.dataset.ok || 'Copiado'); }
});
// Al imprimir la ficha, con los desplegables abiertos (y como estaban al terminar)
let cerradosAlImprimir = [], textosImpresos = [];
// Los cuadros de texto (tus notas, la visita) sólo imprimen lo que se ve en el cuadro: al imprimir, el texto entero va aparte
function textosParaImprimir(doc, de = doc) {
  const hechos = [];
  doc.querySelectorAll('#ficha textarea[id]').forEach(t => {
    const valor = (de.getElementById(t.id) || t).value || '';
    if (!valor.trim()) return;
    const d = doc.createElement('div');
    d.className = 'texto-impreso'; d.textContent = valor;
    t.after(d); hechos.push(d);
  });
  return hechos;
}
addEventListener('beforeprint', () => { cerradosAlImprimir = $$('#ficha details:not([open])'); cerradosAlImprimir.forEach(d => d.open = true); textosImpresos = textosParaImprimir(document); });
addEventListener('afterprint', () => { cerradosAlImprimir.forEach(d => d.open = false); cerradosAlImprimir = []; textosImpresos.forEach(d => d.remove()); textosImpresos = []; });

/* ---------- lo principal del inmueble (motor: caracteristicas.py) ---------- */
const FUENTE_P = { anuncio: 'anuncio', 'tasación': 'tasación', Catastro: 'Catastro' };
const numP = x => { const r = Math.round(x * 10) / 10; return num(r, r % 1 ? 1 : 0); };
function principalHtml(l) {
  const P = l.principal || {}, cat = l.catastro || {}, ob = l.obra || {}, sup = l.superficies || {};
  const viv = l.tipo === 'Vivienda' || P.casa;
  const fte = f => f ? ` <small class="nota-peq">(${esc(FUENTE_P[f] || f)})</small>` : '';
  const nc = (extra = '') => `<span style="color:var(--mute)">No consta</span>${extra}`;
  const dice = (v, txt) => v === true ? 'que sí' : v === false ? 'que no' : txt(v);
  const otro = (x, txt) => x.otro ? ` <small class="nota-peq" style="color:var(--duda)">· ${esc(x.otro.fuente === 'tasación' ? 'la tasación' : 'el anuncio')} dice ${esc(dice(x.otro.v, txt))}</small>` : '';
  const filas = [];
  // m²: los del anuncio y, al lado, los del Catastro si no cuadran (o si el anuncio no los da)
  const m = P.m2 || (sup.construida || sup.util || sup.aprox || cat.sfc ? { construida: sup.construida, util: sup.util, aprox: !sup.construida && !sup.util ? sup.aprox : null, catastro: cat.compartida ? null : cat.sfc, solar: sup.solar } : null);
  if (m) {
    const partes = [m.construida && `${numP(m.construida)} m² construidos`, m.util && `${numP(m.util)} m² útiles`, m.aprox && `${numP(m.aprox)} m²`].filter(Boolean);
    const base = m.construida || m.aprox;
    let txt = partes.length ? partes.join(' · ') + fte('anuncio') : '';
    if (m.catastro && (!base || Math.abs(m.catastro - base) / base > 0.1)) txt += `${txt ? ' · ' : ''}${num(m.catastro)} m² en el Catastro`;
    if (m.solar && P.casa) txt += ` · parcela de ${numP(m.solar)} m²`;
    filas.push(['Superficie', txt || nc()]);
  } else filas.push(['Superficie', nc()]);
  if (viv) {
    const d = P.dorm, dTxt = v => `${v.n} ${v.palabra}`;
    filas.push(['Habitaciones', d ? `${esc(dTxt(d.v))}${d.v.palabra.startsWith('hab') ? ' <small class="nota-peq">(el anuncio puede contar también el salón)</small>' : ''}${fte(d.fuente)}${otro(d, dTxt)}` : nc()]);
    const bTxt = v => [v.banos && `${v.banos} ${v.banos === 1 ? 'baño' : 'baños'}`, v.aseos && `${v.aseos} ${v.aseos === 1 ? 'aseo' : 'aseos'}`].filter(Boolean).join(' y ') || 'ninguno';
    filas.push(['Baños', P.banos ? `${esc(bTxt(P.banos.v))}${fte(P.banos.fuente)}${otro(P.banos, bTxt)}` : nc()]);
    const siNo = v => v === true ? 'Sí' : v === false ? 'No' : String(v);
    const fila = (k, t, txt = siNo) => filas.push([t, P[k] && P[k].v != null ? `${esc(txt(P[k].v))}${fte(P[k].fuente)}${otro(P[k], txt)}` : nc()]);
    fila('garaje', 'Garaje');
    fila('trastero', 'Trastero');
    fila('jardin', 'Jardín o patio', v => v === false ? 'No' : v === 'zona común' ? 'Zona común ajardinada (no es suya)' : v[0].toUpperCase() + v.slice(1));
    fila('terraza', 'Terraza o balcón', v => v[0].toUpperCase() + v.slice(1));
  }
  const a = P.anio || (cat.ant && !cat.compartida ? { v: cat.ant, fuente: 'Catastro' } : ob.ant ? { v: ob.ant, hasta: ob.ant_fin !== ob.ant ? ob.ant_fin : null, fuente: ob.fuente || 'Catastro', edificio: true } : null);
  const conEdificio = viv || ['Local comercial', 'Nave industrial', 'Otros'].includes(l.tipo);
  if (a) {
    const edad = new Date().getFullYear() - a.v;
    filas.push(['Año de construcción', `${a.v}${a.hasta ? '–' + a.hasta : ''}${edad > 0 ? ` <small class="nota-peq">(${edad} años)</small>` : ''}${a.edificio ? ' <small class="nota-peq">(el del edificio, según ' + esc(a.fuente) + ')</small>' : fte(a.fuente)}`]);
  } else if (conEdificio) filas.push(['Año de construcción', nc()]);
  const pl = P.planta;
  if (viv) {
    const asc = P.ascensor;
    filas.push(['Ascensor', asc ? `${asc.v ? 'Sí' : '<b style="color:var(--mal)">No</b>'}${fte(asc.fuente)}${otro(asc, v => v)}`
      : P.casa ? '<span style="color:var(--mute)">Es una casa</span>' : nc(pl >= 3 ? ` <small class="nota-peq" style="color:var(--duda)">· es un ${pl}.º: pregúntalo al administrador antes de pujar</small>` : '')]);
  }
  if (viv || pl != null || ['Local comercial', 'Otros'].includes(l.tipo))
    filas.push(['Planta', P.casa ? 'Casa' : pl === 0 ? 'Bajo' : pl ? `${pl}.ª${P.orient ? ` · ${P.orient === 'interior' ? 'interior' : 'exterior'}` : ''}` : nc()]);
  const pendiente = !l.principal && viv;
  return `<div class="tarjeta" id="s-principal"><h3>Características principales</h3>
    <div class="lista-def principal" style="margin-top:10px">${filas.map(([t, v]) => `<div><small>${t}</small><span>${v}</span></div>`).join('')}</div>
    <p class="nota-peq" style="margin:10px 0 0">${pendiente ? 'Las habitaciones, los baños, el garaje y lo demás se rellenan con la próxima actualización de los datos. ' : ''}Sale de la descripción del anuncio, del informe del perito si se ha podido leer y del Catastro. «No consta» quiere decir que ningún papel lo dice: míralo en la visita o pregúntalo.</p></div>`;
}

/* ---------- datos clave arriba de la ficha ---------- */
function resumenFicha(l, regimen, vClase, vTitulo) {
  const pj = l.pujas_publicas === false ? 'Secretas' : l.pujas?.estado === 'alguna' ? 'Ya tiene' : l.pujas?.estado === 'ninguna' ? 'Ninguna aún' : '—';
  const reg = { nuevo: 'Posterior a la LO 1/2025', anterior: 'Anterior a la LO 1/2025', no: 'No le afecta la LO 1/2025', duda: 'Dudoso: pregúntalo' }[regimen.tipo] || '—';
  const ocu = ocupada(l) ? '<span style="color:var(--mal)">Con ocupantes</span>' : esc((l.posesion || 'Sin dato').replace(/\.$/, ''));
  const color = { mal: 'var(--mal)', duda: 'var(--duda)', bien: 'var(--ok)' }[vClase] || 'inherit';
  const sv = (l.enlaces || {}).street_view;
  return `<div class="tarjeta f-resumen"><div class="datos">
      <div><small>Valor de subasta</small><b>${eur(l.valor)}</b></div><div><small>Puja mínima</small><b>${eur(l.puja_minima)}</b></div>
      <div><small>Depósito</small><b>${eur(l.deposito)}</b></div><div><small>Pujas</small><b>${pj}</b></div></div>
    <div class="lista-def" style="margin-top:10px">
      <div><small>Cargas</small><span><a href="#${slug(l.uid)}" data-ir="s-cargas" style="color:${color}">${esc(vTitulo)}</a></span></div>
      <div><small>Ocupación</small><span>${ocu}</span></div>
      <div><small>Régimen</small><span><a href="#${slug(l.uid)}" data-ir="s-proc">${reg}</a></span></div>
      ${l.cuenta ? `<div><small>Cuenta de consignaciones</small><span>${esc(l.cuenta)}</span></div>` : ''}</div>
    <div class="acciones-f"><button class="boton" id="f-compartir">Compartir</button><button class="boton" id="f-imprimir">Imprimir o PDF</button>${l.valor && quedan(l.fin).h > 0 ? '<button class="boton" id="f-hoja">Hoja de puja</button>' : ''}<button class="boton" id="f-comp" data-uid="${esc(l.uid)}">${S.comparar.includes(l.uid) ? 'Quitar de comparar' : 'Comparar'}</button>${l.fin && quedan(l.fin).h > 0 ? '<button class="boton" id="f-cal">Al calendario</button>' : ''}${sv ? `<a class="boton" href="${esc(sv)}" target="_blank" rel="noopener">Vista de calle</a>` : ''}</div></div>`;
}

/* ---------- pujas y cambios (motor: modelo.resumen_pujas y modelo.cambios) ---------- */
const diaLargo = iso => { if (!iso) return '—'; const [a, m, d] = iso.slice(0, 10).split('-'); return `${+d} ${MESES[+m - 1]} ${a}`; };
// La pestaña de pujas de la subasta en el portal: con la sesión iniciada (Cl@ve, certificado o usuario) enseña el importe
const urlPujas = l => `https://subastas.boe.es/detalleSubasta.php?idSub=${encodeURIComponent(l.id)}&ver=5${l.n_lotes > 1 && l.lote ? `&idLote=${encodeURIComponent(l.lote)}` : ''}`;
/* La puja más alta que has visto tú en el portal con tu sesión (el motor no la puede ver): S.pujaVista[uid] = {e, t}.
   Sólo en tu app y en tu copia privada; no se publica. */
const pujaVistaTxt = uid => {
  const v = S.pujaVista?.[uid]; if (!v) return '';
  const d = new Date(v.t), cuando = `${d.getDate()} ${MESES[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${v.e > 0 ? eur(v.e, 2) : 'sin pujas'} (${cuando})`;
};
let recalcularFicha = null;  // el «recalcular» de la ficha abierta (lo usa el atajo de la puja vista)
function pujaVistaHtml(l) {
  const txt = pujaVistaTxt(l.uid);
  return `<div class="puja-vista" data-pv="${esc(l.uid)}" style="margin-top:10px">
    ${txt ? `<p style="margin:0 0 6px"><b>La más alta que viste:</b> ${txt} <button type="button" class="enlace" data-pv-borrar>Borrar</button></p>` : ''}
    <div class="fila" style="align-items:end;flex-wrap:wrap"><label class="campo sp" style="margin:0;min-width:150px">${txt ? 'Apuntar otra' : 'Apunta la puja más alta que veas en el BOE'}<input type="text" inputmode="decimal" data-pv-imp autocomplete="off" placeholder="80.194,18"></label>
      <button type="button" class="boton" data-pv-ok>Apuntar</button><button type="button" class="boton" data-pv-sin>Sin pujas</button></div>
    <p class="nota-peq" style="margin:4px 0 0">Sólo la ves tú: va en tu copia privada, no se publica.</p></div>`;
}
function pujasHtml(l) {
  if (l.pujas_publicas === false) return '<p class="nota-peq"><b>Pujas secretas:</b> nadie ve las de los demás hasta el final.</p>';
  const boton = /^SUB-/.test(l.id || '') ? `<p style="margin:8px 0 0"><a class="boton" href="${esc(urlPujas(l))}" target="_blank" rel="noopener">Ver la puja en el BOE</a></p>
    <p class="nota-peq" style="margin-top:4px">Abre la pestaña de pujas del portal. Si tienes la sesión iniciada (Cl@ve, certificado o tu usuario), ahí sale el importe de la puja más alta.</p>${pujaVistaHtml(l)}` : '';
  const p = l.pujas;
  if (!p) return boton;
  const d0 = new Date(), hoy = p.comprobado === `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const cuando = hoy ? 'hoy' : `el ${diaLargo(p.comprobado)}`;
  if (p.estado === 'ninguna') return `<p class="nota-peq"><b>Pujas: ninguna todavía</b> (comprobado ${cuando}).</p>` + boton;
  if (p.estado !== 'alguna') return boton;
  const desde = p.antes ? `llegó entre el ${diaLargo(p.antes)} y el ${diaLargo(p.desde)}` : `se vio el ${diaLargo(p.desde)}`;
  return `<p class="nota-peq" style="color:var(--mal)"><b>Ya tiene pujas</b>${p.importe ? `: la más alta es de <b>${eur(p.importe, 2)}</b>` : ''} (comprobado ${cuando}; la primera ${desde}).${p.importe ? '' : ' El portal sólo enseña el importe a usuarios registrados: míralo con el botón de abajo.'}</p>` + boton;
}
function historialHtml(l) {
  const ev = [];
  if (l.primera_vez) ev.push([l.primera_vez, 'La ve la app por primera vez']);
  for (const c of l.cambios || []) {
    if (c.tipo === 'estado') ev.push([c.dia, `Estado: ${c.de} → ${c.a}`]);
    else ev.push([c.dia, `${c.tipo === 'prorroga' ? 'Prórroga por pujas de última hora' : 'Cambia la fecha de cierre'}: ${fecha(c.de)} → ${fecha(c.a)}`]);
  }
  const p = l.pujas;
  if (p?.estado === 'alguna' && p.desde) ev.push([p.desde, p.antes ? `Recibe su primera puja (el ${diaLargo(p.antes)} aún no tenía)` : 'Se ve con pujas']);
  if (!ev.length) return '';
  return ev.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
    .map(([d, t]) => `<div class="fila"><span class="sp">${diaLargo(d)}</span><span>${esc(t)}</span></div>`).join('');
}

/* ---------- tarjeta ---------- */
const sema = c => `<div class="sema"><span><i class="dot favor"></i>${c.favor} a favor</span><span><i class="dot preocupa"></i>${c.preocupa} preocupa</span><span><i class="dot comprobar"></i>${c.comprobar} comprobar</span></div>`;
const corazon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>';
const notaRentab = () => `Rentabilidad estimada de las viviendas enteras: el alquiler oficial de la zona × 11 meses, menos un 15 % de gastos, sobre lo que cuesta comprarla (pujando el 70 % del valor, o lo que hayas puesto en su ficha, más impuestos y gastos). ${S.fin.pct > 0 ? `Con tu hipoteca del ${num(S.fin.pct)} %: lo que queda tras la cuota, sobre lo que pones tú.` : 'Sin hipoteca (la puedes poner en «Más filtros»).'} Las que no se pueden estimar van al final.`;
function rentabTxt(l) {
  const r = rentabDe(l);
  if (r === undefined) return '<span>Rentabilidad: calculando…</span>';
  if (!r) return '';
  return `<span>Alquiler ≈ <b>${eur(r.mes)}</b>/mes · <b style="color:var(--${r.r >= .05 ? 'ok' : r.r >= .03 ? 'duda' : 'mal'})">${num(r.r * 100, 1)} %</b> ${r.conHip ? 'sobre lo que pones' : 'neto'}</span>`;
}
// «72 m² · 3 dorm. · 1 baño · sin ascensor» para la tarjeta de la lista (motor: caracteristicas.corto)
function caracCorta(l) {
  const c = l.carac || {}, p = [];
  if (l.m2) p.push(`${num(l.m2)} m²`);
  if (c.d) p.push(`${c.d} ${c.dh ? 'hab.' : 'dorm.'}`);
  if (c.b) p.push(`${c.b} ${c.b === 1 ? 'baño' : 'baños'}`);
  if (c.a) p.push(`${c.a} ${c.a === 1 ? 'aseo' : 'aseos'}`);
  if (c.asc === true) p.push('ascensor');
  if (c.asc === false) p.push('<span style="color:var(--mal)">sin ascensor</span>');
  if (c.g) p.push('garaje');
  if (c.t) p.push('trastero');
  if (c.j && c.j !== 'zona común') p.push(esc(c.j));
  return p.join(' · ');
}
function tarjeta(l) {
  const q = quedan(l.fin), fav = S.favs.includes(l.uid);
  const ct = caracCorta(l);
  return `<article class="tarjeta${q.h <= 0 ? ' cerrada' : ''}${sinVer(l) ? ' sin-ver' : ''}" data-uid="${esc(l.uid)}">
    <div class="fila"><div class="sp"><h3>${esc(l.titulo)}${l.n_lotes > 1 ? ` <span class="etq">lote ${l.lote}</span>` : ''}${nuevaTxt(l)}</h3>
      <div class="lugar">${esc([l.direccion, l.provincia].filter(Boolean).join(' · '))}</div>${ct ? `<div class="lugar">${ct}</div>` : ''}</div>
      <button class="icono fav ${fav ? 'on' : ''}" data-fav="${esc(l.uid)}" aria-label="Guardar">${corazon}</button></div>
    <div class="cifras"><span>${l.valor || !precio(l) ? `Valor <b>${eur(l.valor)}</b>` : `${l.puja_minima ? 'Puja mínima' : 'Tasación'} <b>${eur(precio(l))}</b>`}</span><span>Depósito <b>${eur(l.deposito)}</b></span><span>${q.h <= 0 ? '<b>Cerrada</b>' : `Cierra <b>${q.txt}</b>`}</span>${ocupada(l) ? '<span style="color:var(--mal)">Con ocupantes</span>' : ''}${rebaja(l) >= .05 ? `<span>−${num(rebaja(l) * 100)} % s/ tasación</span>` : ''}${l.con_pujas === 'alguna' && q.h > 0 && !S.pujaVista?.[l.uid] ? '<span><b>Ya tiene pujas</b></span>' : ''}${S.pujaVista?.[l.uid] ? `<span>Vista: <b>${S.pujaVista[l.uid].e > 0 ? eur(S.pujaVista[l.uid].e) : 'sin pujas'}</b></span>` : ''}${l.aplazada ? '<span>Cierre cambiado</span>' : ''}${l.inunda ? `<span style="color:var(--${l.inunda <= 100 ? 'mal' : 'duda'})">Zona inundable</span>` : ''}${F.orden === 'rentab' ? rentabTxt(l) : ''}</div>
    ${sema(l.riesgos.cuenta)}
    ${S.notas[l.uid] ? `<p class="nota-peq">Nota: ${esc(S.notas[l.uid].slice(0, 90))}</p>` : ''}
    ${botonComp(l.uid)}
  </article>`;
}
// La puja más alta vista en el BOE
document.addEventListener('click', e => {
  const caja = e.target.closest('[data-pv]'); if (!caja) return;
  const uid = caja.dataset.pv;
  let cambio = false;
  if (e.target.closest('[data-pv-ok]')) {
    const n = aNum(caja.querySelector('[data-pv-imp]').value);
    if (!(n > 0)) { toast('Escribe la cantidad que sale en el BOE', 3000); return; }
    S.pujaVista[uid] = { e: Math.round(n * 100) / 100, t: new Date().toISOString() }; cambio = true;
  } else if (e.target.closest('[data-pv-sin]')) { S.pujaVista[uid] = { e: 0, t: new Date().toISOString() }; cambio = true; }
  else if (e.target.closest('[data-pv-borrar]')) { delete S.pujaVista[uid]; cambio = true; }
  if (!cambio) return;
  guardar();
  const l = porUid[uid]; if (l) caja.outerHTML = pujaVistaHtml(l);
  const v = S.pujaVista[uid], chips = $('#s-pujar .chips');
  if (chips && l) {
    chips.querySelector('[data-pv-chip]')?.remove();
    if (v?.e > 0) {
      const b = document.createElement('button');
      b.className = 'chip'; b.dataset.puja = Math.round(v.e); b.dataset.pvChip = '';
      b.textContent = `La más alta que viste · ${kEur(v.e)}`;
      b.addEventListener('click', () => { if (recalcularFicha) recalcularFicha(Math.ceil(+b.dataset.puja)); });
      chips.prepend(b);
    }
  }
  if (l) $$(`article.tarjeta[data-uid="${CSS.escape(uid)}"]`).forEach(t => { t.outerHTML = tarjeta(l); });  // la lista y Guardadas, ya pintadas
  toast(v ? 'Apuntada' : 'Borrada', 2000);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-pv-imp]')) { e.preventDefault(); e.target.closest('[data-pv]')?.querySelector('[data-pv-ok]')?.click(); } });
// Seguimiento: cómo acabó una subasta cerrada y los pasos después de ganarla
document.addEventListener('click', e => {
  const a = e.target.closest('[data-acabo]');
  if (a) {
    e.preventDefault();
    const s = S.fases[a.dataset.acabo];
    if (s) { s.fase = a.dataset.fase; s.t = hoyLocal(); s.foto = fotoDe(a.dataset.acabo, s); if (s.fase === 'ganada') guardarTras(a.dataset.acabo, {}); guardar(); apuntarSeguidas(); pintarGuardadas(); toast(s.fase === 'ganada' ? 'Enhorabuena: abajo tienes los pasos y sus plazos' : 'Pasada a «Perdida»', 3500); }
    return;
  }
  const c = e.target.closest('[data-tras-cal]');
  if (c) { e.preventDefault(); icsPlazos(c.dataset.trasCal); return; }
  const es = e.target.closest('[data-escrito]');
  if (es) { e.preventDefault(); hojaEscrito(es.dataset.uid, es.dataset.escrito); }
});
document.addEventListener('change', e => {
  const d = e.target.closest('details[data-tras]'), uid = d?.dataset.tras;
  if (!uid || !S.fases[uid]) return;
  const t = trasDe(uid), k = e.target.dataset.trasHecho, campo = e.target.dataset.trasCampo;
  if (k) guardarTras(uid, { hechos: { ...(t.hechos || {}), [k]: e.target.checked } });
  else if (campo === 'puja') { const n = aNum(e.target.value); guardarTras(uid, { puja: isFinite(n) && n > 0 ? n : null }); }
  else if (campo === 'aprob' || campo === 'testimonio') guardarTras(uid, { [campo]: fechaValida(e.target.value) });
  else return;
  pintarGuardadas();
});
document.addEventListener('click', e => {
  const cb = e.target.closest('[data-comp]');
  if (cb) { e.stopPropagation(); e.preventDefault(); alternarComparar(cb.dataset.comp); return; }
  const f = e.target.closest('[data-fav]');
  if (f) { e.stopPropagation(); alternarFav(f.dataset.fav); f.classList.toggle('on', S.favs.includes(f.dataset.fav)); return; }
  const t = e.target.closest('article.tarjeta[data-uid]');
  if (t) location.hash = slug(t.dataset.uid);
});
/* ---------- comparar: hasta 3 subastas lado a lado (S.comparar = [uid]) ---------- */
const MAX_COMP = 3;
const botonComp = uid => { const on = S.comparar.includes(uid); return `<button type="button" class="comp-t ${on ? 'on' : ''}" data-comp="${esc(uid)}" aria-pressed="${on}">${on ? '✓ En la comparación' : '+ Comparar'}</button>`; };
function alternarComparar(uid) {
  const esta = S.comparar.includes(uid);
  if (!esta && S.comparar.length >= MAX_COMP) { toast(`Ya comparas ${MAX_COMP}: quita una antes`, 3000); return; }
  S.comparar = esta ? S.comparar.filter(x => x !== uid) : [...S.comparar, uid];
  guardar();
  $$('[data-comp]').forEach(b => { if (b.dataset.comp === uid) b.outerHTML = botonComp(uid); });
  const fb = $('#f-comp'); if (fb && fb.dataset.uid === uid) fb.textContent = S.comparar.includes(uid) ? 'Quitar de comparar' : 'Comparar';
  pintarChipComparar();
  if (vistaActual === 'comparar' && !$('#ficha.on')) pintarComparar();
  toast(esta ? 'Quitada de la comparación' : `Para comparar: ${S.comparar.length} de ${MAX_COMP}`);
}
function pintarChipComparar() {
  const c = $('#chip-comp'); if (!c || !S) return;
  const n = S.comparar.length;
  document.body.classList.toggle('comparando', n > 0);
  c.hidden = !n || vistaActual === 'comparar';
  c.querySelector('b').textContent = n;
}
const textoPujas = l => l.pujas_publicas === false ? 'Secretas' : (l.pujas?.estado || l.con_pujas) === 'alguna' ? '<b style="color:var(--mal)">Ya tiene</b>' : (l.pujas?.estado || l.con_pujas) === 'ninguna' ? 'Ninguna aún' : '—';
const REG_CORTO = { nuevo: 'Posterior a la LO 1/2025', anterior: 'Anterior a la LO 1/2025', no: 'No le afecta', duda: 'Dudoso' };
async function pintarComparar() {
  const v = $('#v-comparar');
  if (!v || !S) return;
  const cab = `<div class="cab"><h1>Comparar</h1><p>Hasta ${MAX_COMP} subastas, lado a lado.</p></div>`;
  if (!S.comparar.length) {
    const favs = S.favs.filter(u => porUid[u] && !cerrada(porUid[u]));
    v.innerHTML = `${cab}<div class="tarjeta"><p class="nota-peq" style="margin-top:0">Abre una subasta y pulsa <b>Comparar</b> (está junto a «Compartir»). Mientras comparas, en las tarjetas de la lista sale «+ Comparar» para añadir otras.</p>
      ${favs.length >= 2 ? `<button class="boton" id="cmp-favs">Comparar mis guardadas${favs.length > MAX_COMP ? ` (las ${MAX_COMP} que cierran antes)` : ''}</button>` : ''}</div>`;
    $('#cmp-favs')?.addEventListener('click', () => {
      S.comparar = favs.map(u => porUid[u]).sort((a, b) => (a.fin || '9').localeCompare(b.fin || '9')).slice(0, MAX_COMP).map(l => l.uid);
      guardar(); pintarChipComparar(); pintarComparar();
    });
    return;
  }
  const pedidas = S.comparar.slice();
  if (!v.querySelector('table.cmp')) v.innerHTML = cab + '<p class="vacio">Cargando…</p>';
  const ls = pedidas.map(u => porUid[u] || null);
  const det = await Promise.allSettled(ls.map(l => l ? asegurarDetalle(l) : null));
  const mer = await cargarMercado();
  if (vistaActual !== 'comparar' || S.comparar.join('|') !== pedidas.join('|')) return;
  const cols = ls.map((l, i) => {
    if (!l) return { uid: pedidas[i], fuera: true };
    const completa = det[i].status === 'fulfilled' && l._completa;
    const m2 = metros(l), ct = costeTotal(l);
    return { uid: l.uid, l, completa, m2, ct, vc: completa ? veredictoCargas(l) : null, reg: completa ? regimenLO(l) : null,
      mot: completa ? motivoSubasta(l) : null, pp: mer.error ? null : precioProbable(l, mer.filas) };
  });
  const vivas = cols.filter(c => !c.fuera);
  // en cada fila numérica se marca la mejor (sólo si hay al menos dos con dato)
  const mejor = (k, menor = true) => {
    const xs = vivas.map(c => c[k]).filter(x => x != null && isFinite(x));
    if (xs.length < 2) return null;
    const b = menor ? Math.min(...xs) : Math.max(...xs);
    return xs.filter(x => x === b).length === xs.length ? null : b;  // si todas empatan, ninguna
  };
  vivas.forEach(c => { c.eurm2 = c.m2 && c.l.valor ? c.l.valor / c.m2 : null; c.rebaja = rebaja(c.l); c.total = c.ct.total; });
  const best = { eurm2: mejor('eurm2'), rebaja: mejor('rebaja', false), total: mejor('total') };
  const marca = (c, k, txt) => best[k] != null && c[k] === best[k] ? `<span class="cmp-mejor">${txt}</span>` : '';
  const sinFicha = '<small class="nota-peq">No se pudo cargar la ficha</small>';
  const FILAS = [
    ['Tipo', c => esc(c.l.tipo || '—')],
    ['Dónde', c => esc([c.l.localidad, c.l.provincia].filter(Boolean).join(', ') || '—')],
    ['Cierra', c => { const q = quedan(c.l.fin); return q.h <= 0 ? '<b>Cerrada</b>' : `${c.l.fin ? esc(dia(c.l.fin)) : '—'}<br><small>${c.l.fin ? 'quedan ' + q.txt : 'fecha por publicar'}</small>`; }],
    ['Valor de subasta', c => eur(c.l.valor)],
    ['Puja mínima', c => eur(c.l.puja_minima)],
    ['Depósito', c => eur(c.l.deposito)],
    ['Superficie', c => c.m2 ? num(c.m2) + ' m²' : '—'],
    ['Valor por m²', c => c.eurm2 ? `${eur(Math.round(c.eurm2))}${marca(c, 'eurm2', 'la más barata')}` : '—'],
    ['Rebaja sobre tasación', c => c.rebaja ? `−${num(c.rebaja * 100)} %${marca(c, 'rebaja', 'la mayor')}` : '—'],
    ['Pujas', c => textoPujas(c.l)],
    ['Ocupación', c => ocupada(c.l) ? '<b style="color:var(--mal)">Con ocupantes</b>' : esc(((c.l.posesion || 'Sin dato').replace(/\.$/, '')).slice(0, 70))],
    ['Cargas', c => !c.vc ? sinFicha : `<span style="color:${{ mal: 'var(--mal)', duda: 'var(--duda)', bien: 'var(--ok)' }[c.vc.clase] || 'inherit'}">${esc(c.vc.titulo)}</span>${c.l.cargas_doc?.caducadas ? `<br><small>${c.l.cargas_doc.caducadas === 1 ? 'una puede haber caducado' : c.l.cargas_doc.caducadas + ' pueden haber caducado'}</small>` : ''}`],
    ['Por qué se subasta', c => c.mot ? esc(c.mot.titulo) : sinFicha],
    ['Régimen', c => c.reg ? esc(REG_CORTO[c.reg.tipo] || '—') : sinFicha],
    ['Precio probable', c => !c.pp ? '—' : c.pp.e50 != null ? `<b>${eur(c.pp.e50)}</b><br><small>${eur(c.pp.e25)} – ${eur(c.pp.e75)}; sin pujas: ${esc(c.pp.sinTxt)}</small>` : c.pp.pocas ? '<small class="nota-peq">Aún pocas parecidas cerradas</small>' : `<small>Sin pujas: ${esc(c.pp.sinTxt)}</small>`],
    ['Tu puja', c => `${eur(c.ct.puja)}${c.l.valor ? `<br><small>${pctTxt(c.ct.puja / c.l.valor * 100)} % del valor${c.ct.tuya ? '' : ' (no la has tocado)'}</small>` : c.ct.tuya ? '' : '<br><small>(no la has tocado)</small>'}`],
    ['Coste total', c => `<b>${eur(c.ct.total)}</b>${marca(c, 'total', 'la más barata')}<br><small>puja + ITP ${eur(c.ct.itp)} + registro ${eur(c.ct.reg)}${c.ct.extra ? ` + otros ${eur(c.ct.extra)}` : ''}</small>`],
    ['Riesgos', c => { const k = c.l.riesgos?.cuenta || {}; return `<span class="cmp-r"><i class="dot favor"></i>${k.favor || 0} <i class="dot preocupa"></i>${k.preocupa || 0} <i class="dot comprobar"></i>${k.comprobar || 0}</span>`; }],
    ['Tu fase', c => { const f = S.fases[c.uid]?.fase; return f ? esc((FASES.find(([k]) => k === f) || [, f])[1]) : '—'; }],
    ['Tu nota', c => S.notas[c.uid] ? `<small>${esc(S.notas[c.uid].slice(0, 120))}${S.notas[c.uid].length > 120 ? '…' : ''}</small>` : '—'],
  ];
  const cabCol = c => c.fuera
    ? `<th><b>Ya no está en los datos</b><small>Puede haber cerrado o la han quitado del portal.</small><button type="button" class="boton" data-cmp-quitar="${esc(c.uid)}">Quitar</button></th>`
    : `<th><a href="#${slug(c.uid)}">${esc(c.l.titulo)}${c.l.n_lotes > 1 ? ` · lote ${c.l.lote}` : ''}</a><small>${esc(c.l.id)}</small><button type="button" class="boton" data-cmp-quitar="${esc(c.uid)}">Quitar</button></th>`;
  const celda = (c, fn) => c.fuera ? '<td>—</td>' : `<td>${fn(c)}</td>`;
  v.innerHTML = `${cab}
    <div class="cmp-scroll"><table class="cmp"><thead><tr><th class="cmp-et" aria-label="Dato"></th>${cols.map(cabCol).join('')}</tr></thead>
    <tbody>${FILAS.map(([et, fn]) => `<tr><th scope="row" class="cmp-et">${et}</th>${cols.map(c => celda(c, fn)).join('')}</tr>`).join('')}</tbody></table></div>
    ${cols.length < MAX_COMP ? `<p class="nota-peq">Puedes añadir ${MAX_COMP - cols.length === 1 ? 'una más' : MAX_COMP - cols.length + ' más'}: en la lista, «+ Comparar» en cada tarjeta, o «Comparar» en su ficha.</p>` : ''}
    <p class="nota-peq">El coste total usa lo que hayas apuntado en la calculadora de cada ficha (tu puja, el ITP, las cargas que sobreviven, deudas, reforma…). Si no has tocado la puja, se cuenta el 70 % del valor (o la puja mínima). El precio probable sale de cómo acabaron subastas parecidas del último año: es la puja máxima del portal, no el precio final.</p>
    ${mer.error ? '<p class="nota-peq">No se han podido cargar los datos del mercado: falta el precio probable.</p>' : ''}
    <button type="button" class="boton" id="cmp-vaciar">Vaciar la comparación</button>`;
  // «Quitar» sólo quita: dos toques seguidos mientras se vuelve a pintar no la añaden otra vez
  $$('[data-cmp-quitar]', v).forEach(b => b.addEventListener('click', () => { if (S.comparar.includes(b.dataset.cmpQuitar)) alternarComparar(b.dataset.cmpQuitar); }));
  $('#cmp-vaciar').addEventListener('click', () => { S.comparar = []; guardar(); $$('[data-comp]').forEach(b => b.outerHTML = botonComp(b.dataset.comp)); pintarChipComparar(); pintarComparar(); });
}
function alternarFav(uid) {
  S.favs = S.favs.includes(uid) ? S.favs.filter(x => x !== uid) : [...S.favs, uid];
  guardar(); apuntarSeguidas(); toast(S.favs.includes(uid) ? 'Guardada' : 'Quitada de guardadas');
}

/* ---------- lista ---------- */
function resumenProvs() {
  if (!F.provs.length) return 'todas';
  const n = F.provs.map(c => LOTES.find(l => l.cod_prov === c)?.provincia).filter(Boolean);
  return n.length > 3 ? `${n.slice(0, 3).join(', ')} y ${n.length - 3} más` : n.join(', ');
}
function pintarLista(soloTarjetas) {
  if (F.fuente) return pintarOtras(soloTarjetas);
  const v = $('#v-lista');
  if (F.orden === 'rentab') {
    const pend = LOTES.filter(l => pasaFiltro(l) && l.cod_prov && !(l.cod_prov in PRECIOS_LISTOS));
    if (pend.length) cargarPreciosLista(pend).then(() => { if (F.orden === 'rentab' && $('#tarjetas')) pintarLista(true); });
  }
  const res = filtrados();
  if (!soloTarjetas || !$('#tarjetas')) {
    const provs = [...new Set(LOTES.map(l => l.cod_prov))].filter(Boolean).map(c => [c, LOTES.find(l => l.cod_prov === c).provincia]).sort((a, b) => a[1].localeCompare(b[1]));
    const tipos = [...new Set(LOTES.map(l => l.tipo))].sort();
    v.innerHTML = `<div class="cab"><h1>Subastas</h1><p id="n-res"></p><p id="n-nuevas" class="nota-peq" style="margin:4px 0 0" hidden></p></div>${segFuentes()}
    <div class="filtros">
      <input type="search" id="f-q" placeholder="Buscar pueblo, calle o identificador" value="${esc(F.q)}">
      ${provs.length > 8 ? `<details class="desp" style="margin:0"><summary>Provincias: <span id="f-provs-res">${esc(resumenProvs())}</span></summary>` : ''}
      <div class="chips" id="f-provs">${provs.map(([c, n]) => `<button class="chip ${F.provs.includes(c) ? 'on' : ''}" data-p="${c}">${esc(n)}</button>`).join('')}</div>
      ${provs.length > 8 ? '</details>' : ''}
      <div class="chips" id="f-tipos">${tipos.map(t => `<button class="chip ${F.tipos.includes(t) ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="chips">
        <button class="chip ${F.sinOcupantes ? 'on' : ''}" id="f-ocu">Sin ocupantes conocidos</button>
        <button class="chip ${F.semana ? 'on' : ''}" id="f-sem">Cierran en 7 días</button>
        <button class="chip ${F.abiertas ? 'on' : ''}" id="f-abi">Ya se puede pujar</button>
        <button class="chip ${F.nuevas ? 'on' : ''}" id="f-nue">Nuevas (${DIAS_NUEVA} días)</button>
        <button class="chip ${F.sinVer ? 'on' : ''}" id="f-sv">Sin ver</button>
        ${LOTES.some(cerrada) ? `<button class="chip ${F.cerradas ? 'on' : ''}" id="f-cer">Incluir cerradas (${LOTES.filter(cerrada).length})</button>` : ''}
      </div>
      <div class="fila">
        <label class="campo sp" style="margin:0">Valor máximo<select id="f-max">${[0, 50e3, 100e3, 150e3, 200e3, 300e3, 500e3].map(x => `<option value="${x}" ${+F.max === x ? 'selected' : ''}>${x ? 'Hasta ' + eur(x) : 'Sin límite'}</option>`).join('')}</select></label>
        <label class="campo sp" style="margin:0">Orden<select id="f-orden">${[['fin', 'Cierran antes'], ['nuevas', 'Más nuevas primero'], ['barata', 'Más baratas'], ['cara', 'Más caras'], ['rebaja', 'Más rebajadas sobre tasación'], ['m2', 'Más baratas por m²'], ['riesgo', 'Menos riesgos'], ['rentab', 'Más rentables alquilando']].map(([k, t]) => `<option value="${k}" ${F.orden === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <p class="nota-peq" id="f-rentab-nota" ${F.orden === 'rentab' ? '' : 'hidden'} style="margin:0">${notaRentab()}</p>
      <details class="desp" style="margin:0" ${masFiltros() ? 'open' : ''}><summary>Más filtros<span id="f-mas-n">${masFiltros() ? ` (${masFiltros()})` : ''}</span></summary>
        <label class="campo" style="margin:8px 0 0">Valor mínimo<select id="f-min">${[0, 25e3, 50e3, 100e3, 150e3, 200e3, 300e3].map(x => `<option value="${x}" ${+F.min === x ? 'selected' : ''}>${x ? 'Desde ' + eur(x) : 'Sin mínimo'}</option>`).join('')}</select></label>
        <div class="fila" style="margin-top:8px">
          <label class="campo sp" style="margin:0">m² mínimos<select id="f-m2min">${[0, 30, 50, 70, 90, 120, 150, 200, 500].map(x => `<option value="${x}" ${+F.m2min === x ? 'selected' : ''}>${x ? 'Desde ' + x + ' m²' : 'Sin mínimo'}</option>`).join('')}</select></label>
          <label class="campo sp" style="margin:0">m² máximos<select id="f-m2max">${[0, 50, 70, 90, 120, 150, 200, 300, 1000].map(x => `<option value="${x}" ${+F.m2max === x ? 'selected' : ''}>${x ? 'Hasta ' + x + ' m²' : 'Sin máximo'}</option>`).join('')}</select></label>
        </div>
        <p class="nota-peq" style="margin:10px 0 4px">Tu hipoteca (para la cuota y la rentabilidad)</p>
        <div class="fila" style="gap:8px">
          <label class="campo sp" style="margin:0">% que financias<input type="text" id="f-hpct" inputmode="decimal" autocomplete="off" value="${S.fin.pct || ''}" placeholder="0: sin hipoteca"></label>
          <label class="campo sp" style="margin:0">Interés (%)<input type="text" id="f-hint" inputmode="decimal" autocomplete="off" value="${S.fin.int === 3 ? '' : S.fin.int}" placeholder="3"></label>
          <label class="campo sp" style="margin:0">Años<input type="text" id="f-hanios" inputmode="decimal" autocomplete="off" value="${S.fin.anios === 25 ? '' : S.fin.anios}" placeholder="25"></label>
        </div>
        <label class="campo" style="margin:8px 0 0">Cuota máxima al mes<select id="f-cuota" ${S.fin.pct > 0 ? '' : 'disabled'}>${[0, 300, 400, 500, 600, 700, 800, 1000, 1200, 1500].map(x => `<option value="${x}" ${S.fin.cuota === x ? 'selected' : ''}>${x ? 'Hasta ' + eur(x) : 'Sin límite'}</option>`).join('')}</select></label>
        <p class="nota-peq" id="f-cuota-nota" style="margin:4px 0 0">${S.fin.pct > 0 ? 'La cuota es la del préstamo sobre el 70 % del valor (o sobre tu puja, si la has puesto en la ficha). Las fichas usan esta hipoteca si no pones otra.' : 'Pon el % que financias para filtrar por cuota.'}</p>
        <p class="nota-peq" style="margin:10px 0 4px">Pujas</p>
        <div class="chips" id="f-pujas">${[['sin', 'Sin pujas todavía'], ['con', 'Ya tienen pujas'], ['secretas', 'Pujas secretas']].map(([k, t]) => `<button class="chip ${F.pujas === k ? 'on' : ''}" data-v="${k}">${t}</button>`).join('')}</div>
        <p class="nota-peq" style="margin:10px 0 4px">Qué se subasta</p>
        <div class="chips" id="f-derecho">${[['pleno', 'La finca entera'], ['parte', 'Una parte indivisa'], ['usufructo', 'Usufructo o nuda propiedad']].map(([k, t]) => `<button class="chip ${F.derecho === k ? 'on' : ''}" data-v="${k}">${t}</button>`).join('')}</div>
        <p class="nota-peq" style="margin:10px 0 4px">Quién subasta</p>
        <div class="chips" id="f-quien">${Object.entries(QUIEN).filter(([, [, cl]]) => LOTES.some(l => cl.includes(l.clase))).map(([k, [t]]) => `<button class="chip ${F.clases.includes(k) ? 'on' : ''}" data-v="${k}">${t}</button>`).join('')}</div>
        <p class="nota-peq">Los m² son los del Catastro o, si no, los del anuncio; las pujas, lo que dice el portal en su última consulta (sólo se miran a diario las que cierran en 10 días).</p>
      </details>
      <button class="boton" id="f-csv" style="min-height:40px">Descargar la lista en CSV (Excel)</button>
    </div>
    <div id="tarjetas"></div>`;
    $('#f-q').addEventListener('input', e => cambiarFiltro({ q: e.target.value }));
    atarFuentes();
    $('#f-provs').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const p = b.dataset.p; b.classList.toggle('on'); cambiarFiltro({ provs: F.provs.includes(p) ? F.provs.filter(x => x !== p) : [...F.provs, p] }); });
    $('#f-tipos').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t; b.classList.toggle('on'); cambiarFiltro({ tipos: F.tipos.includes(t) ? F.tipos.filter(x => x !== t) : [...F.tipos, t] }); });
    $('#f-ocu').addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ sinOcupantes: !F.sinOcupantes }); });
    $('#f-sem').addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ semana: !F.semana }); });
    $('#f-abi').addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ abiertas: !F.abiertas }); });
    $('#f-nue').addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ nuevas: !F.nuevas }); });
    $('#f-sv').addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ sinVer: !F.sinVer }); pintarAvisoNuevas(); });
    $('#f-cer')?.addEventListener('click', e => { e.target.classList.toggle('on'); cambiarFiltro({ cerradas: !F.cerradas }); });
    $('#f-max').addEventListener('change', e => cambiarFiltro({ max: +e.target.value }));
    $('#f-orden').addEventListener('change', e => { $('#f-rentab-nota').hidden = e.target.value !== 'rentab'; cambiarFiltro({ orden: e.target.value }); });
    const finCampo = (id, k, min, max, def) => $(id).addEventListener('change', e => {
      const v = aNum(e.target.value);
      S.fin[k] = e.target.value.trim() === '' || isNaN(v) ? def : Math.min(max, Math.max(min, v));
      if (k === 'pct') { $('#f-cuota').disabled = !(S.fin.pct > 0); $('#f-cuota-nota').textContent = S.fin.pct > 0 ? 'La cuota es la del préstamo sobre el 70 % del valor (o sobre tu puja, si la has puesto en la ficha). Las fichas usan esta hipoteca si no pones otra.' : 'Pon el % que financias para filtrar por cuota.'; }
      guardar(); mostrados = 60; pintarLista(true); if (mapa) pintarPines();
    });
    finCampo('#f-hpct', 'pct', 0, 100, 0); finCampo('#f-hint', 'int', 0, 30, 3); finCampo('#f-hanios', 'anios', 1, 40, 25);
    $('#f-cuota').addEventListener('change', e => { S.fin.cuota = +e.target.value; guardar(); mostrados = 60; pintarLista(true); if (mapa) pintarPines(); });
    $('#f-min').addEventListener('change', e => cambiarFiltro({ min: +e.target.value }));
    $('#f-m2min').addEventListener('change', e => cambiarFiltro({ m2min: +e.target.value }));
    $('#f-m2max').addEventListener('change', e => cambiarFiltro({ m2max: +e.target.value }));
    const unico = (id, k) => $(id).addEventListener('click', e => {  // chips de una sola opción: otra vez la misma, la quita
      const b = e.target.closest('[data-v]'); if (!b) return;
      const v = F[k] === b.dataset.v ? '' : b.dataset.v;
      $$('[data-v]', $(id)).forEach(x => x.classList.toggle('on', x.dataset.v === v));
      cambiarFiltro({ [k]: v });
    });
    unico('#f-pujas', 'pujas'); unico('#f-derecho', 'derecho');
    $('#f-quien').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const k = b.dataset.v; b.classList.toggle('on'); cambiarFiltro({ clases: F.clases.includes(k) ? F.clases.filter(x => x !== k) : [...F.clases, k] }); });
    $('#f-csv').addEventListener('click', () => descargarCsv(filtrados()));
  }
  const abiertas = LOTES.filter(l => !cerrada(l)).length;
  $('#n-res').textContent = `${res.length} de ${F.cerradas ? LOTES.length : abiertas} inmuebles en subasta · fichas ${fechaDatos()}`;
  pintarAvisoNuevas();
  $('#tarjetas').innerHTML = res.length
    ? res.slice(0, mostrados).map(tarjeta).join('') + (res.length > mostrados ? `<button class="boton ancho" id="ver-mas">Ver ${Math.min(60, res.length - mostrados)} más (quedan ${res.length - mostrados})</button>` : '')
    : '<p class="vacio">Ninguna subasta con estos filtros.</p>';
  $('#ver-mas')?.addEventListener('click', () => { mostrados += 60; pintarLista(true); });
  const rp = $('#f-provs-res'); if (rp) rp.textContent = resumenProvs();
  const mn = $('#f-mas-n'); if (mn) mn.textContent = masFiltros() ? ` (${masFiltros()})` : '';
  const nr = $('#f-rentab-nota'); if (nr) nr.textContent = notaRentab();
}
/* ---------- otras fuentes: procuradores y sección V del BOE (datos/otras.json, ver motor/fuentes.py) ---------- */
let OTRAS = null;
const cargarOtras = () => OTRAS ||= fetch('datos/otras.json?v=' + encodeURIComponent(D.generado || ''), { cache: 'no-cache' })
  .then(r => r.ok ? r.json() : r.status === 404 ? { procuradores: [], boe: [] } : Promise.reject(new Error('HTTP ' + r.status)))
  .then(o => ({ procuradores: Array.isArray(o.procuradores) ? o.procuradores : [], boe: Array.isArray(o.boe) ? o.boe : [], leido: o.procuradores_leido }))
  .catch(e => { OTRAS = null; return { procuradores: [], boe: [], error: e.message || 'sin conexión' }; });
function segFuentes() {
  const n = D.otras || {};
  if (!n.procuradores && !n.boe && !F.fuente) return '';
  return `<div class="chips" id="f-fuente" style="margin:0 0 10px">${[['', 'Portal del BOE'], ['procu', 'Procuradores'], ['boe', 'Otras del BOE']].map(([k, t]) =>
    `<button class="chip ${F.fuente === k ? 'on' : ''}" data-f="${k}">${t}${k === 'procu' && n.procuradores ? ` (${n.procuradores})` : k === 'boe' && n.boe ? ` (${n.boe})` : ''}</button>`).join('')}</div>`;
}
function atarFuentes() {
  const s = $('#f-fuente'); if (!s) return;
  s.onclick = e => { const b = e.target.closest('[data-f]'); if (!b || b.dataset.f === F.fuente) return; F.fuente = b.dataset.f; S.filtros = { ...F }; guardar(); mostrados = 60; pintarLista(); };
}
const precioOtra = x => { if (x.fuente !== 'boe') return x.proceso === 'Cesión de remate' ? null : x.puja_minima || x.valoracion || null;
  const t = (x.lotes || []).map(l => l.tipo_licitacion).filter(v => v > 0); return t.length ? Math.min(...t) : null; };
function pasaOtra(x) {
  if (F.provs.length && !F.provs.includes(x.cod_prov) && !(x.provs || []).some(p => F.provs.includes(p))) return false;
  if (F.fuente === 'boe' && F.organismos.length && !F.organismos.includes(x.organismo || 'Otros')) return false;
  if (F.fuente === 'procu' && F.tipos.length && !F.tipos.includes(x.tipo)) return false;
  if (F.fuente === 'procu' && F.procesos.length && !F.procesos.includes(x.proceso)) return false;
  const p = precioOtra(x);
  if (F.max && !(p != null && isFinite(p) && p <= F.max)) return false;
  if (F.q) {
    const t = sinAcentos([x.titulo, x.localidad, x.provincia, x.descripcion, x.ubicacion, x.emisor, x.ref, x.id, ...(x.lotes || []).map(l => l.descripcion)].filter(Boolean).join(' ')).replace(/\s+/g, ' ');
    if (!t.includes(sinAcentos(F.q).replace(/\s+/g, ' ').trim())) return false;
  }
  return true;
}
const filaDef = (k, v) => v ? `<div><small>${esc(k)}</small><span>${esc(v)}</span></div>` : '';
function tarjetaProcu(x) {
  const q = quedan(x.fin), p = x.puja_minima, cesion = x.proceso === 'Cesión de remate';
  const ocu = x.ocupada === true || (x.ocupada == null && ocupada(x));
  return `<article class="tarjeta otra"><h3>${esc(x.titulo)}</h3><div class="lugar">${esc([x.localidad, x.provincia].filter(Boolean).join(' · '))}</div>
    <div class="cifras"><span class="etq">${esc(x.proceso || 'Subasta')}</span>${x.valoracion ? `<span>${cesion ? 'Valoración (no es el precio)' : 'Valoración'} <b>${eur(x.valoracion)}</b></span>` : ''}${cesion ? '<span>Precio: <b>se negocia con el acreedor</b></span>' : p ? `<span>Puja mínima <b>${eur(p)}</b></span>` : ''}${x.deposito ? `<span>Depósito <b>${eur(x.deposito)}</b></span>` : ''}<span>${q.h <= 0 ? '<b>Cerrada</b>' : cesion ? `Anuncio hasta el <b>${dia(x.fin)}</b>` : `Cierra <b>${q.txt}</b>`}</span>${x.porcentaje && x.porcentaje < 100 ? `<span style="color:var(--mal)">Sólo el ${num(x.porcentaje, x.porcentaje % 1 ? 2 : 0)} %</span>` : ''}${ocu ? '<span style="color:var(--mal)">Con ocupantes</span>' : ''}${/^s[ií](?![a-zñ])/i.test(x.cargas || '') ? '<span style="color:var(--mal)">Dice que hay cargas: mira «Más datos»</span>' : ''}</div>
    ${x.descripcion || x.posesion || x.cargas ? `<details class="desp" style="margin:8px 0"><summary>Más datos</summary><div class="lista-def" style="margin-top:8px">
      ${filaDef('Descripción', x.descripcion)}${filaDef('Ubicación', x.ubicacion)}${filaDef('Ocupación', x.posesion)}${filaDef('Cargas', x.cargas)}
      ${filaDef('Deudas de comunidad', x.deuda_comunidad)}${filaDef('IBI', x.deuda_ibi)}${filaDef('Gastos de gestión', x.gastos_gestion)}
      ${filaDef('Registro', x.registro)}${filaDef('Visitas', x.visitas)}${x.rc ? `<div><small>Referencia catastral</small><span><a href="https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?rc1=${esc(x.rc.slice(0, 7))}&rc2=${esc(x.rc.slice(7, 14))}" target="_blank" rel="noopener">${esc(x.rc)}</a></span></div>` : ''}
      ${x.ref ? filaDef('Referencia', x.ref) : ''}</div></details>` : '<p class="nota-peq">Ficha aún sin leer: se leen unas cuantas cada día.</p>'}
    ${cesion ? `<p class="nota-peq">Para saber qué precio pide el acreedor por la cesión, pregunta al portal: su correo de ayuda (soporte@subastasprocuradores.com) sale en cada ficha.</p>` : ''}
    <div class="enlaces"><a class="boton" href="${esc(x.url)}" target="_blank" rel="noopener">Ver en Subastas Procuradores</a><a class="boton" href="mailto:soporte@subastasprocuradores.com?subject=${encodeURIComponent('Consulta: ' + (x.ref ? 'referencia ' + x.ref : x.titulo || ''))}&body=${encodeURIComponent(mensajeProcu(x))}">Escribir al portal</a><button class="boton" data-copiar="${esc(mensajeProcu(x))}" data-ok="Mensaje copiado">Copiar mensaje</button></div></article>`;
}
/* Mensaje ya escrito para preguntar por un inmueble del portal de los procuradores */
function mensajeProcu(x) {
  const que = `${x.titulo}${x.localidad ? ' (' + x.localidad + ')' : ''}${x.ref ? ', referencia ' + x.ref : ''}`;
  return x.proceso === 'Cesión de remate'
    ? `Buenos días:\n\nMe interesa la cesión de remate de ${que} (${x.url}). ¿Podrían indicarme qué precio pide el acreedor, si el inmueble está ocupado, qué cargas quedan y cuáles son los pasos y plazos para la cesión?\n\nGracias.`
    : `Buenos días:\n\nMe interesa ${que} (${x.url}). ¿Podrían indicarme si se puede visitar, si está ocupado y qué cargas o deudas tiene?\n\nGracias.`;
}
function tarjetaBoe(x) {
  const lotes = (x.lotes || []).map(l => `<div><small>Lote ${esc(l.lote)}${l.localidad ? ` · ${esc(l.localidad)}${l.provincia && l.provincia !== l.localidad ? ' (' + esc(l.provincia) + ')' : ''}` : ''}${l.tipo_licitacion ? ` · tipo ${eur(l.tipo_licitacion)}` : ''}${l.garantia ? ` · garantía ${eur(l.garantia, 2)}` : ''}${l.m2 ? ` · ${num(l.m2, l.m2 % 1 ? 2 : 0)} m²` : ''}</small><span>${esc(l.descripcion)}</span></div>`).join('');
  const lugar = [x.localidad, x.provincia].filter(Boolean).join(' · ') || (x.provs?.length ? `${x.provs.length} provincias: ${x.provs.map(c => PROV_NOMBRE[c] || c).join(', ')}` : x.titulo);
  return `<article class="tarjeta otra"><h3>${esc(x.emisor || 'Anuncio de subasta')}</h3><div class="lugar">${esc(lugar)}</div>
    <div class="cifras">${x.cambio ? '<span class="etq" style="color:var(--duda)">Cambio en una subasta ya anunciada</span>' : ''}${x.organismo && x.organismo !== 'Otros' ? `<span class="etq">${esc(x.organismo)}</span>` : ''}${x.plazo_ofertas ? `<span>Ofertas hasta el <b>${diaLargo(x.plazo_ofertas)}</b></span>` : ''}${x.fecha_subasta ? `<span>Subasta el <b>${diaLargo(x.fecha_subasta)}</b></span>` : ''}${x.sobre_cerrado ? '<span>En sobre cerrado</span>' : ''}<span>BOE ${diaLargo(x.fecha_boe)}</span></div>
    ${lotes ? `<div class="lista-def" style="margin:8px 0">${lotes}</div>` : ''}
    <p class="nota-peq" style="margin:0 0 8px">${esc(x.titulo)}</p>
    <div class="fila"><a class="boton sp" href="${esc(x.url)}" target="_blank" rel="noopener">Anuncio en el BOE</a>${x.pdf ? `<a class="boton sp" href="${esc(x.pdf)}" target="_blank" rel="noopener">PDF</a>` : ''}</div></article>`;
}
async function pintarOtras(soloTarjetas) {
  const v = $('#v-lista'), fuente = F.fuente;
  if (!soloTarjetas || !$('#otras-filtros')) {
    v.innerHTML = `<div class="cab"><h1>Subastas</h1><p id="n-res">Cargando…</p></div>${segFuentes()}<div class="filtros" id="otras-filtros"></div><div id="tarjetas"></div>`;
    atarFuentes();
  }
  const o = await cargarOtras();
  if (F.fuente !== fuente || !$('#otras-filtros')) return;
  const items = fuente === 'procu' ? o.procuradores : o.boe;
  if (!$('#f-q')) {
    const provs = [...new Map(items.flatMap(x => [...new Set([x.cod_prov, ...(x.provs || [])].filter(Boolean))].map(c => [c, (c === x.cod_prov && x.provincia) || PROV_NOMBRE[c] || c]))).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    const tipos = [...new Set(items.map(x => x.tipo).filter(Boolean))].sort();
    const procesos = [...new Set(items.map(x => x.proceso).filter(Boolean))].sort();
    const organismos = fuente === 'boe' ? [...new Set(items.map(x => x.organismo).filter(Boolean))].sort((a, b) => (a === 'Otros') - (b === 'Otros') || a.localeCompare(b)) : [];
    $('#otras-filtros').innerHTML = `<p class="nota-peq" style="margin-top:0">${fuente === 'procu'
      ? 'Portal de subastas de los Procuradores. «Subasta» y «Venta directa»: ventas de juzgados y concursos por entidad especializada (art. 641 LEC o, en los concursos, la Ley Concursal), con sus propias reglas (depósito, gastos de gestión, condiciones particulares). «Cesión de remate» (casi todo lo que hay): el acreedor, normalmente un banco, se adjudicó el remate en la subasta judicial con la facultad de cederlo a un tercero (art. 647.3 LEC); lo que compras es esa cesión, el precio se pacta con él y el juzgado adjudica directamente a quien la compra. Aquí no hay precio de salida: la valoración no es lo que pagarías. Lee siempre las condiciones de cada una.'
      : 'Inmuebles que venden el Estado (Patrimonio del Estado, en las Delegaciones de Economía y Hacienda), Defensa (INVIED), la Seguridad Social, Adif, ayuntamientos y otras administraciones, anunciados en la sección V del BOE y fuera del Portal de Subastas: se puja en sobre cerrado, ante una mesa o por internet, en la fecha que diga el anuncio. Lee el pliego de condiciones.'}${o.error ? ` <b style="color:var(--mal)">No se han podido cargar (${esc(o.error)}).</b>` : ''}</p>
      <input type="search" id="f-q" placeholder="Buscar pueblo, calle o referencia" value="${esc(F.q)}">
      ${provs.length ? `<details class="desp" style="margin:0"><summary>Provincias${F.provs.length ? ` (${F.provs.length})` : ''}</summary><div class="chips" id="o-provs">${provs.map(([c, n]) => `<button class="chip ${F.provs.includes(c) ? 'on' : ''}" data-p="${c}">${esc(n)}</button>`).join('')}</div></details>` : ''}
      ${tipos.length > 1 ? `<div class="chips" id="o-tipos">${tipos.map(t => `<button class="chip ${F.tipos.includes(t) ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      ${organismos.length > 1 ? `<div class="chips" id="o-organismos">${organismos.map(t => `<button class="chip ${F.organismos.includes(t) ? 'on' : ''}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      ${procesos.length > 1 ? `<div class="chips" id="o-procesos">${procesos.map(t => `<button class="chip ${F.procesos.includes(t) ? 'on' : ''}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      <label class="campo" style="margin:0">Precio máximo<select id="o-max">${[0, 50e3, 100e3, 150e3, 200e3, 300e3, 500e3].map(x => `<option value="${x}" ${+F.max === x ? 'selected' : ''}>${x ? 'Hasta ' + eur(x) : 'Sin límite'}</option>`).join('')}</select></label>`;
    $('#f-q').addEventListener('input', e => cambiarFiltro({ q: e.target.value }));
    $('#o-provs')?.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; b.classList.toggle('on'); const p = b.dataset.p; cambiarFiltro({ provs: F.provs.includes(p) ? F.provs.filter(x => x !== p) : [...F.provs, p] }); });
    $('#o-tipos')?.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; b.classList.toggle('on'); const t = b.dataset.t; cambiarFiltro({ tipos: F.tipos.includes(t) ? F.tipos.filter(x => x !== t) : [...F.tipos, t] }); });
    $('#o-organismos')?.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; b.classList.toggle('on'); const t = b.dataset.v; cambiarFiltro({ organismos: F.organismos.includes(t) ? F.organismos.filter(x => x !== t) : [...F.organismos, t] }); });
    $('#o-procesos')?.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; b.classList.toggle('on'); const t = b.dataset.v; cambiarFiltro({ procesos: F.procesos.includes(t) ? F.procesos.filter(x => x !== t) : [...F.procesos, t] }); });
    $('#o-max').addEventListener('change', e => cambiarFiltro({ max: +e.target.value }));
  }
  const res = items.filter(pasaOtra);
  $('#n-res').textContent = `${res.length} de ${items.length} ${fuente === 'procu' ? 'inmuebles en el portal de los procuradores' : 'anuncios de subasta de inmuebles en el BOE'}${fuente === 'procu' && F.max ? ' (las cesiones de remate no tienen precio y no salen con un precio máximo)' : ''}`;
  $('#tarjetas').innerHTML = res.length ? res.slice(0, mostrados).map(fuente === 'procu' ? tarjetaProcu : tarjetaBoe).join('')
    + (res.length > mostrados ? `<button class="boton ancho" id="ver-mas">Ver ${Math.min(60, res.length - mostrados)} más (quedan ${res.length - mostrados})</button>` : '')
    : `<p class="vacio">${items.length ? 'Ninguna con estos filtros.' : 'Todavía no hay datos de esta fuente: se leen cada mañana.'}</p>`;
  $('#ver-mas')?.addEventListener('click', () => { mostrados += 60; pintarOtras(true); });
}
const masFiltros = () => [F.min, F.m2min, F.m2max, F.pujas, F.derecho, F.clases?.length, S.fin.cuota > 0 && S.fin.pct > 0].filter(Boolean).length;
function descargarCsv(lotes) {
  const cols = [['Subasta', l => l.id], ['Lote', l => l.n_lotes > 1 ? l.lote : ''], ['Título', l => l.titulo], ['Tipo', l => l.tipo],
    ['Dirección', l => l.direccion], ['Localidad', l => l.localidad], ['Provincia', l => l.provincia], ['m²', l => l.m2 ?? ''],
    ['Valor de subasta', l => l.valor ?? ''], ['Tasación', l => l.tasacion ?? ''], ['Puja mínima', l => l.puja_minima ?? ''], ['Depósito', l => l.deposito ?? ''],
    ['Rebaja sobre tasación (%)', l => rebaja(l) == null ? '' : Math.round(rebaja(l) * 1000) / 10], ['€/m²', l => eurM2(l) == null ? '' : Math.round(eurM2(l))],
    ['Cierra', l => l.fin ? fecha(l.fin) : ''], ['Ocupantes', l => ocupada(l) ? 'Sí' : ''],
    ['Pujas', l => ({ sin: 'Ninguna', con: 'Ya tiene', secretas: 'Secretas' })[estadoPujas(l)] || ''],
    ['A favor', l => l.riesgos.cuenta.favor], ['Preocupa', l => l.riesgos.cuenta.preocupa], ['Por comprobar', l => l.riesgos.cuenta.comprobar],
    ['Nota', l => S.notas[l.uid] || ''], ['Enlace', l => l.url]];
  const celda = v => typeof v === 'number' ? String(v).replace('.', ',') : /[";\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const csv = '\ufeff' + [cols.map(c => c[0]), ...lotes.map(l => cols.map(c => c[1](l) ?? ''))].map(r => r.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `subastas-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`${lotes.length} subastas en el CSV`);
}

/* ---------- mapa ---------- */
let mapa, capaPines, capaBase, capaCalle, capaSat, selUid;
const ESTILO_PROV = { color: '#8f7aa8', weight: .7, opacity: .6, fillColor: '#2b1c33', fillOpacity: 1 };
const TESELAS = {
  calle: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }],
  sat: ['https://www.ign.es/wms-inspire/pnoa-ma?', { layers: 'OI.OrthoimageCoverage', format: 'image/jpeg', attribution: 'PNOA © IGN', maxZoom: 19 }],
};
// ¿Se pueden cargar teselas de fuera? Sí en tu PC, en la red de casa y en la web publicada (github.io…);
// no dentro de Claude, que las bloquea
const enClaude = /(^|\.)(claude\.ai|claudeusercontent\.com|anthropic\.com)$/.test(location.hostname) || location.protocol === 'file:';
const enCasa = !enClaude;
function capaTeselas(tipo, mini) {
  const [url, op] = TESELAS[tipo];
  const c = tipo === 'sat' ? L.tileLayer.wms(url, op) : L.tileLayer(url, op);
  c.bien = 0; c.mal = 0;
  c.on('tileload', () => c.bien++);
  c.on('tileerror', () => { c.mal++; if (!mini && !c.bien && c.mal >= 3) sinTeselas(); });
  return c;
}
let ultimaCapa = 'base';
function ponerCapa(tipo) {
  if (tipo !== 'base') ultimaCapa = tipo;
  $$('.capas button').forEach(x => x.classList.toggle('on', x.dataset.c === tipo));
  [capaCalle, capaSat].forEach(c => mapa.removeLayer(c));
  // Con teselas, un zoom con decimales deja rayas finas entre ellas: se redondea; el mapa de provincias admite medios
  mapa.options.zoomSnap = tipo === 'base' ? 0.5 : 1;
  // hacia fuera, para que no se salga de la pantalla lo que se estaba viendo
  if (tipo !== 'base' && mapa.getZoom() % 1) mapa.setZoom(Math.floor(mapa.getZoom()), { animate: false });
  if (tipo === 'calle') capaCalle.addTo(mapa);
  if (tipo === 'sat') capaSat.addTo(mapa);
}
// Ninguna tesela llega: se vuelve al mapa de provincias y se dice por qué
function sinTeselas() {
  ponerCapa('base');
  const a = $('#aviso-capa');
  const que = tipo => tipo === 'sat' ? 'el satélite' : 'las calles';
  a.textContent = enCasa ? `No se ${ultimaCapa === 'sat' ? 'ha' : 'han'} podido cargar ${que(ultimaCapa)}: el servidor de mapas no contesta o no hay internet en este aparato. Prueba otra vez en un rato.`
    : 'Dentro de Claude no se pueden cargar las calles ni el satélite. Ábrela en tu web publicada (github.io) o en tu ordenador (http://localhost:8000).';
  a.style.top = ($('.barra-mapa').getBoundingClientRect().bottom + 8) + 'px';
  a.style.display = 'block'; clearTimeout(a._t); a._t = setTimeout(() => a.style.display = 'none', 7000);
}
function pintarMapa() {
  const v = $('#v-mapa');
  if (!window.L) { v.innerHTML = '<div class="cab" style="padding:calc(var(--safe-t) + 14px) 16px"><h1>Mapa</h1><p>No se ha podido cargar la librería del mapa. Revisa la conexión; mientras tanto tienes todas las subastas en la Lista.</p><a class="boton prim" href="#lista">Ver la lista</a></div>'; return; }
  if (mapa) { setTimeout(() => mapa.invalidateSize(), 0); pintarPines(); return; }
  v.innerHTML = `<div id="mapa"></div>
    <div class="barra-mapa"><div><b id="m-n"></b><small>Fichas ${fechaDatos()}<span id="m-sin"></span></small></div><span class="sp"></span>
      <div class="capas" role="group" aria-label="Capas"><button class="on" data-c="base">Mapa</button><button data-c="calle">Calles</button><button data-c="sat">Satélite</button></div></div>
    <div class="aviso-capa" id="aviso-capa" role="status"></div>
    <div class="tarjeta-mapa" id="t-mapa"></div>`;
  mapa = L.map('mapa', { zoomControl: false, attributionControl: true, minZoom: 4, maxZoom: 18, zoomSnap: 0.5 })
    .fitBounds([[36.0, -9.4], [43.8, 3.4]]);  // la península entera
  L.control.zoom({ position: 'bottomright' }).addTo(mapa);
  mapa.attributionControl.setPrefix(false).addAttribution('Provincias © IGN (es-atlas)');
  // Las provincias van en un panel por debajo de las teselas (200): con Calles o Satélite, las teselas quedan encima
  mapa.createPane('provincias').style.zIndex = 150;
  capaBase = L.geoJSON(PROV, { pane: 'provincias', interactive: false, style: ESTILO_PROV }).addTo(mapa);
  capaCalle = capaTeselas('calle');
  capaSat = capaTeselas('sat');
  $('.capas').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { $('#aviso-capa').style.display = 'none'; ponerCapa(b.dataset.c); S.capa = b.dataset.c; guardar(); } });
  capaPines = L.layerGroup().addTo(mapa);
  mapa.on('zoomend moveend', pintarPines);
  mapa.on('click', () => { $('#t-mapa').classList.remove('on'); selUid = null; pintarPines(); });
  // Encuadre: las subastas de la península y Baleares (Canarias tiene su recuadro natural abajo a la izquierda);
  // si sólo hay de Canarias, Canarias
  const pts = filtrados().filter(l => l.lat), pen = pts.filter(l => l.lat > 34);
  const cuadro = (pen.length ? pen : pts).map(l => [l.lat, l.lon]);
  if (cuadro.length) mapa.fitBounds(L.latLngBounds(cuadro), { maxZoom: 9, paddingTopLeft: [20, 100], paddingBottomRight: [20, 30] });
  ponerCapa(capaInicial());
  pintarPines();
}
// La capa elegida se recuerda; la primera vez, Calles si la app está en tu servidor (allí cargan las teselas)
const capaInicial = () => ['base', 'calle', 'sat'].includes(S.capa) ? S.capa : (enCasa ? 'calle' : 'base');
function pintarPines() {
  if (!mapa || !capaPines) return;
  capaPines.clearLayers();
  const todas = filtrados(), pts = todas.filter(l => l.lat), sinSitio = todas.length - pts.length;
  $('#m-n').textContent = `${pts.length} ${pts.length === 1 ? 'inmueble' : 'inmuebles'}`;
  const conFiltros = F.q || F.provs?.length || F.tipos?.length || F.max || F.sinOcupantes || F.semana || F.abiertas;
  const canarias = pts.filter(l => l.lat < 30).length, verCan = canarias && canarias < pts.length && !mapa.getBounds().contains([28.3, -15.6]);
  $('#m-sin').innerHTML = (sinSitio ? ` · ${sinSitio} sin ubicar` : '') + (verCan ? ` · <a href="#" id="ir-canarias">${canarias} en Canarias</a>` : '') + (conFiltros ? ' · <a href="#lista">con filtros</a>' : '');
  $('#ir-canarias')?.addEventListener('click', e => { e.preventDefault(); mapa.fitBounds([[27.6, -18.2], [29.5, -13.3]]); });
  // Se juntan los pines que se taparían entre sí (una etiqueta mide unos 64 × 34 px);
  // (también de cerca: dos etiquetas encima de un grupo lo dejarían sin poder tocarse)
  const juntar = true, pisa = (a, b) => Math.abs(a.x - b.x) < 64 && Math.abs(a.y - b.y) < 34;
  const grupos = [];
  const sumar = (g, ls, sx, sy) => { g.ls.push(...ls); g.sx += sx; g.sy += sy; g.x = g.sx / g.ls.length; g.y = g.sy / g.ls.length; };
  for (const l of pts) {
    const p = mapa.latLngToLayerPoint([l.lat, l.lon]);
    const g = grupos.find(g => juntar ? pisa(g, p) : Math.abs(g.ls[0].lat - l.lat) < 1e-5 && Math.abs(g.ls[0].lon - l.lon) < 1e-5);
    if (g) sumar(g, [l], p.x, p.y); else grupos.push({ ls: [l], sx: p.x, sy: p.y, x: p.x, y: p.y });
  }
  // Al moverse los centros, dos grupos pueden acabar pisándose: se juntan hasta que no quede ninguno
  for (let otra = juntar; otra;) {
    otra = false;
    for (let i = 0; i < grupos.length && !otra; i++) for (let j = i + 1; j < grupos.length; j++) {
      if (pisa(grupos[i], grupos[j])) { const [b] = grupos.splice(j, 1); sumar(grupos[i], b.ls, b.sx, b.sy); otra = true; break; }
    }
  }
  for (const { ls: g } of grupos) {
    if (g.length === 1) {
      const l = g[0];
      const icon = L.divIcon({ className: '', iconSize: null, html: `<span class="pin ${ocupada(l) ? 'ocupa' : ''} ${l.uid === selUid ? 'sel' : ''}">${kEur(precio(l))}</span>` });
      L.marker([l.lat, l.lon], { icon, keyboard: true, title: l.titulo }).on('click', e => { L.DomEvent.stop(e); verEnMapa(l); }).addTo(capaPines);
    } else {
      const lat = g.reduce((s, l) => s + l.lat, 0) / g.length, lon = g.reduce((s, l) => s + l.lon, 0) / g.length;
      const icon = L.divIcon({ className: '', iconSize: null, html: `<span class="grupo">${g.length}</span>` });
      const mismoSitio = g.every(x => Math.abs(x.lat - g[0].lat) < 1e-5 && Math.abs(x.lon - g[0].lon) < 1e-5);
      L.marker([lat, lon], { icon, keyboard: true, title: `${g.length} inmuebles` }).on('click', e => {
        L.DomEvent.stop(e);
        if (mismoSitio || mapa.getZoom() >= 15) return verGrupo(g);
        // Se acerca a sus subastas; si ya caben en pantalla (el grupo es por solaparse), se acerca dos niveles sobre él
        const caja = L.latLngBounds(g.map(l => [l.lat, l.lon])).pad(.6), z = Math.min(mapa.getBoundsZoom(caja), 15);
        if (z > mapa.getZoom()) mapa.fitBounds(caja, { maxZoom: 15 });
        else mapa.setView([lat, lon], Math.min(mapa.getZoom() + 2, 15));
      }).addTo(capaPines);
    }
  }
}
function verGrupo(g) {
  selUid = null; pintarPines();
  const t = $('#t-mapa');
  t.innerHTML = `<div class="fila" style="margin-bottom:8px"><b class="sp">${g.length} inmuebles ${g.every(x => Math.abs(x.lat - g[0].lat) < 1e-5 && Math.abs(x.lon - g[0].lon) < 1e-5) ? 'en el mismo sitio' : 'aquí cerca'}</b><button class="icono" id="t-cerrar" aria-label="Cerrar">✕</button></div>
    <div class="lista-grupo" style="max-height:46vh;overflow-y:auto">${g.map(tarjeta).join('')}</div>`;
  $('#t-cerrar').onclick = () => t.classList.remove('on');
  t.classList.add('on');
}
function verEnMapa(l) {
  selUid = l.uid; pintarPines();
  const t = $('#t-mapa');
  t.innerHTML = `${tarjeta(l).replace(/class="tarjeta( cerrada)?"/, 'class="tarjeta$1" style="margin:0;border:0;padding:0;background:none"')}
    <a class="boton prim ancho" style="margin-top:12px" href="#${slug(l.uid)}">Ver la ficha</a>
    <p class="nota-peq" style="margin:8px 0 0">Ubicación: ${ubicacion(l, 'aproximada')}</p>`;
  t.classList.add('on');
}

/* ---------- avisos ---------- */
/* ---------- avisos para quien usa la app de otro: su canal de ntfy (va en su copia privada; el ordenador del dueño lo lee) ---------- */
const esDueno = () => !GH || (duenoWeb() ? GH.repo.toLowerCase() === `${duenoWeb()}/${REPO_GH}`.toLowerCase() : GH.repo.toLowerCase().endsWith('/' + REPO_GH));
const duenoDe = repo => String(repo || '').split('/')[0];
function canalHtml() {
  const t = S.ntfy;
  return `<div class="tarjeta" id="canal"><h3>Avisos en tu móvil</h3>
    <p class="nota-peq" style="margin-top:4px">El ordenador de <b>${esc(duenoDe(GH.repo))}</b> mira cada mañana tus búsquedas y lo que sigues, y te avisa con la app gratuita <b>ntfy</b>: subastas nuevas que encajan, las que cierran sin pujas, cambios en tus guardadas, plazos si ganas una y un resumen los lunes.</p>
    ${t ? `<p style="margin:8px 0 4px">Tu canal: <b style="user-select:all">${esc(t)}</b></p>
      <ol class="nota-peq" style="padding-left:18px"><li>Instala <b>ntfy</b> (App Store o Google Play).</li><li>Ábrela, pulsa <b>+</b>, escribe tu canal tal cual y pulsa «Subscribe».</li><li>Listo: los avisos empiezan a llegar a partir de mañana.</li></ol>
      <div class="fila" style="flex-wrap:wrap"><button class="boton sp" data-copiar="${esc(t)}" data-ok="Canal copiado">Copiar el canal</button><button class="boton sp" id="canal-otro">Usar otro</button><button class="boton sp" id="canal-quitar">Quitar</button></div>
      <p class="nota-peq">No se lo des a nadie: quien lo sepa puede leer tus avisos.</p>`
    : `<p class="nota-peq">Crea tu canal: es un nombre difícil de adivinar que sólo sabrás tú.</p>
      <button class="boton prim ancho" id="canal-crear">Crear mi canal de avisos</button>
      <label class="campo" style="margin-top:10px">O escribe uno que ya uses en ntfy<input type="text" id="canal-propio" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="letras, números, - o _ (6 o más)"></label>
      <p class="nota-peq" id="canal-msg" role="status"></p>`}</div>`;
}
function atarCanal() {
  const poner = t => { S.ntfy = t; guardar(); pintarAvisos(); };
  $('#canal-crear')?.addEventListener('click', () => poner('subastas-' + [...crypto.getRandomValues(new Uint8Array(8))].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('')));
  $('#canal-propio')?.addEventListener('change', e => {
    const t = e.target.value.trim();
    if (TEMA_NTFY.test(t)) poner(t); else $('#canal-msg').textContent = 'Sólo letras sin acentos, números, - o _, de 6 a 64.';
  });
  $('#canal-otro')?.addEventListener('click', () => { if (confirm('¿Cambiar de canal? Tendrás que suscribirte al nuevo en ntfy.')) poner(''); });
  $('#canal-quitar')?.addEventListener('click', () => { if (confirm('¿Quitar tu canal? Dejarán de llegarte avisos.')) poner(''); });
}
function pintarAvisos() {
  const v = $('#v-avisos');
  const items = S.busquedas.map((b, i) => {
    const res = LOTES.filter(l => pasaFiltro(l, b.f));
    const nuevas = res.filter(l => !(b.vistos || []).includes(l.uid));
    return `<div class="tarjeta"><div class="fila"><div class="sp"><h3>${esc(b.nombre)}</h3>
      <div class="lugar">${res.length} inmuebles${nuevas.length ? ` · <b style="color:var(--rosa)">${nuevas.length} nuevas</b>` : ''}</div></div>
      <button class="boton" data-ver="${i}">Ver</button><button class="icono" data-borrar="${i}" aria-label="Borrar búsqueda">✕</button></div></div>`;
  }).join('');
  v.innerHTML = `<div class="cab"><h1>Avisos</h1><p>Guarda los filtros que te interesan. Aquí verás cuántas subastas nuevas encajan desde la última vez que miraste.</p></div>
    <div class="tarjeta"><label class="campo">Nombre de la búsqueda<input type="text" id="b-nombre" placeholder="Pisos en Gipuzkoa hasta 200.000 €"></label>
      <p class="nota-peq">Se guardan los filtros que tengas puestos ahora en la lista (${filtrados().length} inmuebles).</p>
      <button class="boton prim ancho" id="b-guardar">Guardar búsqueda</button></div>
    ${items || '<p class="vacio">Todavía no tienes búsquedas guardadas.</p>'}
    ${(D.descubiertas || []).length ? `<details class="desp"><summary>Nuevas en el BOE, sin ficha leída (${D.descubiertas.length})</summary>
      <p class="nota-peq">El motor las ha visto en los anuncios del BOE de los últimos días, pero no ha leído su ficha (el portal pide que no lo lean programas). Ábrelas en el portal para ver cifras y cargas.</p>
      ${D.descubiertas.slice(0, 60).map(d => `<a class="boton ancho" style="justify-content:space-between;margin-bottom:8px;font-weight:500" href="${esc(d.url)}" target="_blank" rel="noopener"><span>${esc(d.lugar || d.departamento || 'Subasta')}${d.provincia && sinAcentos(d.provincia) !== sinAcentos(d.lugar) ? ' · ' + esc(d.provincia) : ''}<br><small class="nota-peq">${esc(d.id)}</small></span><small class="nota-peq">BOE ${dia(d.fecha_boe)}</small></a>`).join('')}</details>` : ''}
    ${GH && !esDueno() ? canalHtml() : ''}
    <details class="desp"${GH && !esDueno() ? ' hidden' : ''}><summary>Avisos en el móvil aunque no abras la app</summary>
      <p class="nota-peq">El motor de datos que corre cada día en tu ordenador te manda una notificación cuando entra una subasta que encaja, con la app gratuita ntfy (o con Telegram). En el móvil: instala ntfy, pulsa «+» y suscríbete a tu tema (el que pone en <code>config.json</code>, en <code>avisos.ntfy_tema</code>). Al tocar el aviso se abre aquí la ficha.</p>
      <p class="nota-peq">${GH ? 'Tus búsquedas guardadas aquí ya avisan solas: van en la copia automática que el ordenador baja cada mañana.' : 'Para que te avise de tus búsquedas guardadas aquí, conecta la copia automática (Guardadas → «Copia de seguridad, avisos y resumen semanal») y avisarán solas. También puedes copiarlas y pegarlas en <code>config.json</code>, dentro de <code>avisos.busquedas</code>.'}</p>
      <p class="nota-peq">¿Te ha pasado la app otra persona? Conecta primero la copia con el repositorio y el token que te ha dado (Guardadas → «Copia de seguridad») y aquí podrás crear tu canal de avisos.</p>
      <button class="boton ancho" id="b-copiar">Copiar mis búsquedas para el motor</button></details>`;
  atarCanal();
  $('#b-guardar').onclick = () => {
    const nombre = $('#b-nombre').value.trim() || `Búsqueda ${S.busquedas.length + 1}`;
    S.busquedas.push({ nombre, f: { ...F, fuente: '', procesos: [], nuevas: false, sinVer: false }, vistos: filtrados().map(l => l.uid) }); guardar(); pintarAvisos(); toast('Búsqueda guardada');
  };
  $('#b-copiar').onclick = () => copiar(JSON.stringify(S.busquedas.map(b => ({ nombre: b.nombre, provincias: b.f.provs, tipos: b.f.tipos, precio_max: b.f.max || undefined, precio_min: b.f.min || undefined, m2_min: b.f.m2min || undefined, m2_max: b.f.m2max || undefined, pujas: b.f.pujas || undefined, derecho: b.f.derecho || undefined, clases: b.f.clases?.length ? b.f.clases : undefined, texto: b.f.q || undefined, sin_ocupantes_conocidos: b.f.sinOcupantes || undefined, cierra_en_dias: b.f.semana ? 7 : undefined, solo_abiertas: b.f.abiertas || undefined })), null, 2), 'Búsquedas copiadas');
  v.onclick = e => {
    const ver = e.target.closest('[data-ver]'), bor = e.target.closest('[data-borrar]');
    if (ver) { const b = S.busquedas[+ver.dataset.ver]; b.vistos = LOTES.filter(l => pasaFiltro(l, b.f)).map(l => l.uid); guardar(); Object.assign(F, b.f); S.filtros = { ...F }; pintarLista(); location.hash = 'lista'; }
    if (bor) { S.busquedas.splice(+bor.dataset.borrar, 1); guardar(); pintarAvisos(); }
  };
}

/* ---------- guardadas ---------- */
/* ---------- seguimiento por fases (S.fases[uid] = {fase, paso, fecha, t, foto}) ---------- */
const FASES = [['estudio', 'En estudio'], ['visita', 'Visita y documentos'], ['preparada', 'Puja preparada'], ['pujada', 'Pujada'],
  ['ganada', 'Ganada'], ['perdida', 'Perdida'], ['descartada', 'Descartada']];
// Lo justo para seguir viéndola cuando cierre y desaparezca de los datos
// La foto de la subasta para el seguimiento, con lo último que se sabe: lo que falte ahora (ficha sin abrir) sale de la foto guardada
const CLASE_ID = { JA: 'judicial_apremio', JV: 'judicial_voluntaria', JC: 'concursal', AT: 'aeat', RC: 'tributaria', GA: 'administrativa' };
function limpiaFoto(f) {  // una foto guardada (o de una copia cargada) con cada campo de su tipo
  f = esObj(f) ? f : {};
  const txt = x => typeof x === 'string' && x.trim() ? x : null, n = x => Number.isFinite(x) ? x : null;
  const o = { titulo: txt(f.titulo), lugar: txt(f.lugar), valor: n(f.valor), fin: txt(f.fin) && !isNaN(new Date(f.fin)) ? f.fin : null, url: txt(f.url), id: txt(f.id), lote: f.lote ?? null,
    clase: txt(f.clase), regimen: txt(f.regimen), cuenta: txt(f.cuenta), ocupada: typeof f.ocupada === 'boolean' ? f.ocupada : null,
    ccaa: txt(f.ccaa), expediente: txt(f.expediente), puja: n(f.puja),
    // para los escritos tras ganar (datos públicos del anuncio)
    autoridad: txt(f.autoridad), bien: txt(f.bien) ? f.bien.slice(0, 700) : null, deposito: n(f.deposito), direccion: txt(f.direccion),
    registro: txt(f.registro), finca: txt(f.finca), idufir: txt(f.idufir) };
  if (!o.clase && o.id) o.clase = CLASE_ID[/^SUB-([A-Z]{2})-/.exec(o.id)?.[1]] || null;  // fotos de antes de guardar la clase
  return o;
}
const fotoDe = (uid, s) => { const l = porUid[uid], f = limpiaFoto(s?.foto); if (!l) return f; const n = limpiaFoto(fotoLote(l)); for (const k in n) if (n[k] == null && f[k] != null) n[k] = f[k]; return n; };
const fotoLote = l => ({ titulo: l.titulo, lugar: [l.localidad, l.provincia].filter(Boolean).join(', '), valor: l.valor, fin: l.fin, url: l.url, id: l.id, lote: l.n_lotes > 1 ? l.lote : null,
  clase: l.clase || null, regimen: l._completa ? regimenLO(l).tipo : null, cuenta: l.cuenta || null, ocupada: l.posesion ? ocupada(l) : null, ccaa: l.ccaa || null,
  expediente: l.expediente || null, puja: S.calc[l.uid]?.puja ?? null,
  autoridad: l.autoridad || null, bien: l.descripcion || l.resumen || null, deposito: l.deposito ?? null,
  direccion: [l.direccion, [l.cp, l.localidad].filter(Boolean).join(' '), l.provincia].filter(Boolean).join(', ') || null,
  ...(r => ({ registro: r.registro, finca: r.finca }))(datosRegistro(l.inscripcion || l.descripcion)), idufir: l.idufir || null });
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* ---------- diario de visita: fotos en IndexedDB (sólo en este navegador), lo demás en S.visitas ---------- */
const VISITA_CHECKS = ['Buzón con correo acumulado', 'Parece habitada (luces, persianas, ropa tendida)', 'Fachada y portal en buen estado',
  'Tiene ascensor', 'He hablado con vecinos o con el portero', 'Tengo el contacto del administrador de fincas', 'Zona tranquila y con servicios cerca'];
function bdFotos() {
  return bdFotos.p ||= new Promise((ok, mal) => {
    const r = indexedDB.open('subastas-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  }).catch(e => { bdFotos.p = null; throw e; });
}
const fotoOp = (modo, hacer) => bdFotos().then(db => new Promise((ok, mal) => {
  const tx = db.transaction('fotos', modo), r = hacer(tx.objectStore('fotos'));
  tx.oncomplete = () => ok(r?.result); tx.onerror = () => mal(tx.error); tx.onabort = () => mal(tx.error || new Error('cancelado'));
}));
const fotoGuardar = (id, blob) => fotoOp('readwrite', st => st.put(blob, id));
const fotoLeer = id => fotoOp('readonly', st => st.get(id));
const fotoBorrar = id => fotoOp('readwrite', st => st.delete(id));
/* La foto, reducida a 1600 px de lado y en JPEG: así caben muchas (el navegador ya la endereza según la cámara) */
function reducirFoto(fichero) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(fichero), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? ok(b) : mal(new Error('no se pudo convertir')), 'image/jpeg', .82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('no es una imagen que el navegador sepa abrir')); };
    img.src = url;
  });
}
function visitaHtml(l) {
  const v = S.visitas[l.uid] || {};
  const hechos = Array.isArray(v.checks) ? v.checks : [];
  return `<section class="f-sec" id="s-visita"><h2>Tu visita</h2>
    <div class="tarjeta">
      <label class="campo" style="margin-top:0">Día de la visita<input type="date" id="v-fecha" value="${esc(v.fecha || '')}"></label>
      <div style="margin-top:8px">${VISITA_CHECKS.map((t, i) => `<label class="check"><input type="checkbox" data-vcheck="${i}" ${hechos.includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
      <label class="campo">Lo que has visto<textarea id="v-notas" rows="4" placeholder="Estado del portal y la escalera, buzón, vecinos, ruido, aparcamiento…">${esc(v.notas || '')}</textarea></label>
      <div class="fotos-v" id="v-fotos"></div>
      <label class="boton" style="cursor:pointer;margin-top:10px">Añadir fotos<input type="file" id="v-subir" accept="image/*" multiple hidden></label>
      <p class="nota-peq">Las fotos se guardan sólo en este navegador: no van a internet ni en la copia de seguridad. Salen en «Imprimir o PDF». En el iPhone, Safari puede borrar los datos de una web que no abres en una semana; si tienes la app en la pantalla de inicio, no.</p>
    </div></section>`;
}
let urlsFotos = [];
async function pintarFotosVisita(l) {
  const caja = $('#v-fotos');
  if (!caja) return;
  urlsFotos.forEach(u => URL.revokeObjectURL(u)); urlsFotos = [];
  const ids = (S.visitas[l.uid]?.fotos || []).filter(x => typeof x === 'string');
  if (!ids.length) { caja.innerHTML = ''; return; }
  let blobs;
  try { blobs = await Promise.all(ids.map(id => fotoLeer(id).catch(() => null))); }
  catch { caja.innerHTML = '<p class="nota-peq">Este navegador no deja leer las fotos guardadas.</p>'; return; }
  if ($('#v-fotos') !== caja) return;
  const faltan = blobs.filter(b => !b).length;
  caja.innerHTML = ids.map((id, i) => {
    if (!blobs[i]) return '';
    const u = URL.createObjectURL(blobs[i]); urlsFotos.push(u);
    return `<figure><a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Foto ${i + 1} de la visita"></a><button class="icono" data-borrar-foto="${esc(id)}" aria-label="Borrar la foto ${i + 1}">×</button></figure>`;
  }).join('') + (faltan ? `<p class="nota-peq">${faltan === 1 ? 'Una foto está' : faltan + ' fotos están'} en otro navegador o se ha borrado.</p>` : '');
}
function atarVisita(l) {
  const st = () => (S.visitas[l.uid] ||= {});
  $('#v-fecha')?.addEventListener('change', e => { st().fecha = e.target.value || ''; guardar(); });
  $('#v-notas')?.addEventListener('input', e => { st().notas = e.target.value; guardar(); });
  $$('[data-vcheck]').forEach(x => x.addEventListener('change', () => { st().checks = $$('[data-vcheck]').filter(c => c.checked).map(c => +c.dataset.vcheck); guardar(); }));
  $('#v-subir')?.addEventListener('change', async e => {
    const ficheros = [...(e.target.files || [])]; e.target.value = '';
    if (!ficheros.length) return;
    toast(ficheros.length === 1 ? 'Guardando la foto…' : `Guardando ${ficheros.length} fotos…`);
    let bien = 0;
    for (const f of ficheros) {
      try {
        const id = `${l.uid}|${Date.now()}|${Math.random().toString(36).slice(2, 8)}`;
        await fotoGuardar(id, await reducirFoto(f));
        (st().fotos ||= []).push(id); bien++;
      } catch (err) { toast('Una foto no se ha podido guardar: ' + (err?.message || err), 4000); }
    }
    guardar(); pintarFotosVisita(l);
    if (bien) toast(bien === 1 ? 'Foto guardada' : `${bien} fotos guardadas`);
  });
  $('#v-fotos')?.addEventListener('click', async e => {
    const b = e.target.closest('[data-borrar-foto]');
    if (!b) return;
    e.preventDefault();
    if (!confirm('¿Borrar esta foto?')) return;
    const id = b.dataset.borrarFoto;
    try { await fotoBorrar(id); } catch { /* si no estaba, da igual */ }
    st().fotos = (st().fotos || []).filter(x => x !== id); guardar(); pintarFotosVisita(l);
  });
  pintarFotosVisita(l);
}

/* ---------- PDF en el iPhone abierto desde el icono de la pantalla de inicio: ahí window.print() no hace nada,
   así que se dibuja la ficha (con el estilo de impresión) y se hace el PDF aquí mismo ---------- */
const LIBS_PDF = [
  ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H'],
  ['https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js', 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3'],
];
const imprimeMal = () => navigator.standalone === true;  // app de la pantalla de inicio del iPhone
function cargarScript([src, sri]) {
  return new Promise((ok, mal) => {
    const ya = document.querySelector(`script[data-lib="${src}"]`);
    if (ya?.dataset.listo) return ok();
    ya?.remove();
    const sc = document.createElement('script');
    sc.src = src; sc.integrity = sri; sc.crossOrigin = 'anonymous'; sc.dataset.lib = src;
    sc.onload = () => { sc.dataset.listo = '1'; ok(); };
    sc.onerror = () => { sc.remove(); mal(new Error('no se ha podido descargar')); };
    document.head.appendChild(sc);
  });
}
function estiloPdf() {  // las reglas de «@media print», también para html.pdf-modo (lo que se dibuja en el PDF)
  if ($('#estilo-pdf')) return;
  const reglas = [];
  for (const hoja of document.styleSheets) {
    let rs;
    try { rs = hoja.cssRules; } catch { continue; }  // las hojas de otros dominios (las fuentes) no se dejan leer
    for (const r of rs) {
      if (!r.media || !/\bprint\b/.test(r.media.mediaText)) continue;
      for (const x of r.cssRules) {
        if (!x.selectorText) continue;
        const sel = x.selectorText.split(',').map(t => t.trim()).map(t => /^(:root|html)(?![\w-])/.test(t) ? t.replace(/^(:root|html)/, 'html.pdf-modo') : 'html.pdf-modo ' + t).join(', ');
        reglas.push(`${sel}{${x.style.cssText}}`);
      }
    }
  }
  // html2canvas no entiende color-mix(): en el PDF, colores fijos
  reglas.push('html.pdf-modo .f-cab, html.pdf-modo .barra-mapa{background:#fff}',
    'html.pdf-modo .veredicto.bien{background:#e6f3ec}', 'html.pdf-modo .veredicto.duda{background:#fbf1dd}', 'html.pdf-modo .veredicto.mal{background:#fbe5e8}');
  const st = document.createElement('style');
  st.id = 'estilo-pdf'; st.textContent = reglas.join('\n');
  document.head.appendChild(st);
}
function barraPdf(texto, boton, alPulsar, alVer) {  // aviso abajo con un botón (compartir pide que lo pulses tú) y, si hay, «Ver»
  $('#barra-pdf')?.remove();
  const b = document.createElement('div');
  b.id = 'barra-pdf'; b.className = 'barra-pdf';
  b.innerHTML = `<span>${esc(texto)}</span>${alVer ? '<button class="boton" id="bp-ver">Ver</button>' : ''}${boton ? `<button class="boton prim" id="bp-ok">${esc(boton)}</button>` : ''}<button class="icono" id="bp-x" aria-label="Cerrar">×</button>`;
  document.body.appendChild(b);
  $('#bp-x').onclick = () => b.remove();
  if (boton) $('#bp-ok').onclick = () => { alPulsar(); };
  if (alVer) $('#bp-ver').onclick = () => { alVer(); };
  return b;
}
/* Ver el PDF dentro de la app, página a página (son las mismas imágenes que lleva el PDF). En el iPhone, abierta desde el
   icono, un PDF no se puede abrir en otra pestaña y en un marco sólo se vería la primera página. */
function verPaginas(paginas, titulo, boton, alPulsar) {
  $('#visor-pdf')?.remove();
  const volverA = document.activeElement;
  const v = document.createElement('div');
  v.id = 'visor-pdf'; v.className = 'visor-pdf';
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Vista previa del PDF');
  v.innerHTML = `<div class="vp-cab"><b class="sp">${esc(titulo)}</b><button class="boton" id="vp-zoom">Ampliar</button>${boton ? `<button class="boton prim" id="vp-ok">${esc(boton)}</button>` : ''}<button class="icono" id="vp-x" aria-label="Cerrar la vista previa">×</button></div>
    <div class="vp-cuerpo">${paginas.map((src, i) => `<figure><img src="${src}" alt="Página ${i + 1}" decoding="async"${i > 1 ? ' loading="lazy"' : ''}><figcaption>Página ${i + 1} de ${paginas.length}</figcaption></figure>`).join('')}</div>`;
  document.body.appendChild(v);
  document.documentElement.classList.add('visor-abierto');
  // lo de detrás, inerte mientras se ve el PDF (el tabulador no se escapa del visor)
  const detras = [...document.body.children].filter(e => e !== v && !e.inert);
  detras.forEach(e => { e.inert = true; });
  const cerrar = () => {
    v.remove(); document.documentElement.classList.remove('visor-abierto'); removeEventListener('keydown', tecla, true);
    detras.forEach(e => { e.inert = false; });
    if (volverA?.isConnected) volverA.focus({ preventScroll: true });
  };
  const tecla = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); cerrar(); } };
  addEventListener('keydown', tecla, true);
  $('#vp-x').onclick = cerrar;
  $('#vp-zoom').onclick = e => { const g = v.classList.toggle('grande'); e.target.textContent = g ? 'Reducir' : 'Ampliar'; };
  if (boton) $('#vp-ok').onclick = () => alPulsar();
  $('#vp-x').focus();
}
let haciendoPdf = false;
async function pdfFicha(l, otro = null) {  // otro: { sel, nombre, alClonar } para hacer el PDF de otro elemento (la hoja de puja)
  if (haciendoPdf) return;
  const SEL = otro?.sel || '#ficha';
  haciendoPdf = true;
  barraPdf('Preparando el PDF…');
  try {
    for (const x of LIBS_PDF) await cargarScript(x);
    estiloPdf();
    const ficha = $(SEL), ANCHO = 760;
    let alto = 0, cortes = [];
    const opciones = escala => ({
      scale: escala, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: ANCHO + 32,
      onclone: doc => {
        doc.documentElement.classList.add('pdf-modo');
        doc.querySelectorAll(SEL + ' details').forEach(d => { d.open = true; });
        textosParaImprimir(doc, document);
        otro?.alClonar?.(doc);
        const f = doc.querySelector(SEL), arriba = f.getBoundingClientRect().top;
        alto = f.getBoundingClientRect().height;
        // dónde se puede cortar una página sin partir un párrafo, una fila o una tarjeta
        cortes = [...f.querySelectorAll('p,li,h2,h3,h4,.tarjeta,.lista-def>div,tr,figure,.veredicto,.grupo-r,.f-sec')]
          .map(e => e.getBoundingClientRect().bottom - arriba).filter(y => y > 0).sort((a, b) => a - b);
      },
    });
    await html2canvas(ficha, opciones(0.05));  // primero sólo se mide
    // el iPhone no deja lienzos de más de ~16 millones de píxeles: la escala se ajusta a lo larga que sea la ficha
    const escala = Math.max(0.6, Math.min(2, Math.sqrt(14e6 / (ANCHO * Math.max(alto, 1)))));
    const lienzo = await html2canvas(ficha, opciones(escala));
    const anchoCss = lienzo.width / escala, pagina = anchoCss * 277 / 190;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const paginas = [];  // las imágenes de cada página, para verlas en la app
    let y0 = 0, n = 0;
    while (y0 < alto - 2 && n < 80) {
      const tope = y0 + pagina;
      // 3 px por debajo del final del párrafo: así las colas de la última línea (p, g…) no asoman en la página siguiente
      const corte = tope >= alto ? alto : Math.min(tope, (cortes.filter(c => c > y0 + pagina * 0.5 && c + 3 <= tope).pop() ?? tope - 3) + 3);
      const y1 = Math.max(corte, y0 + 20);
      const trozo = document.createElement('canvas');
      trozo.width = lienzo.width; trozo.height = Math.max(1, Math.round((y1 - y0) * escala));
      const cx = trozo.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, trozo.width, trozo.height);
      cx.drawImage(lienzo, 0, Math.round(y0 * escala), lienzo.width, trozo.height, 0, 0, lienzo.width, trozo.height);
      if (n) pdf.addPage();
      const img = trozo.toDataURL('image/jpeg', 0.85);
      paginas.push(img);
      pdf.addImage(img, 'JPEG', 10, 10, 190, (y1 - y0) * 190 / anchoCss);
      trozo.width = trozo.height = 0;  // el iPhone tiene poca memoria para lienzos: se sueltan en cuanto se usan
      pdf.setFontSize(8); pdf.setTextColor(120);
      pdf.text(`${l.id}${l.n_lotes > 1 ? ' · lote ' + l.lote : ''} · página ${n + 1}`, 200, 292, { align: 'right' });
      y0 = y1; n++;
    }
    lienzo.width = lienzo.height = 0;
    const nombre = otro?.nombre || `Subasta ${l.id}${l.n_lotes > 1 ? ' lote ' + l.lote : ''}.pdf`;
    const blob = pdf.output('blob');
    const fichero = typeof File === 'function' ? new File([blob], nombre, { type: 'application/pdf' }) : null;
    const listo = `PDF listo (${n} ${n === 1 ? 'página' : 'páginas'})`;
    if (fichero && navigator.canShare?.({ files: [fichero] })) {
      // compartir necesita que lo pulses tú: con el PDF ya hecho, un botón (Imprimir, Guardar en Archivos, Mail…)
      const compartir = () => navigator.share({ files: [fichero], title: l.titulo }).then(() => { $('#barra-pdf')?.remove(); }).catch(() => {});
      barraPdf(listo, 'Imprimir o guardar', compartir, () => verPaginas(paginas, nombre, 'Imprimir o guardar', compartir));
    } else {
      const u = URL.createObjectURL(blob);
      const descargar = () => { const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); };
      barraPdf(listo, 'Descargar', descargar, () => verPaginas(paginas, nombre, 'Descargar', descargar));
      setTimeout(() => URL.revokeObjectURL(u), 60 * 60e3);
    }
  } catch (e) {
    barraPdf(/descargar/.test(e?.message || '') ? 'Para hacer el PDF hace falta conexión a internet.' : 'No se ha podido hacer el PDF: ' + (e?.message || e));
  } finally {
    haciendoPdf = false;
  }
}

/* ---------- añadir al calendario (.ics): apertura, cierre con avisos y recordatorio del pago del resto ---------- */
const icsTexto = t => String(t ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsFecha = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsDia = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
function icsPlegar(linea) {  // RFC 5545: como mucho 75 bytes por línea; las siguientes empiezan con un espacio
  const enc = new TextEncoder(), out = [];
  let actual = '', bytes = 0;
  for (const ch of linea) {
    const b = enc.encode(ch).length;
    if (bytes + b > 74) { out.push(actual); actual = ' ' + ch; bytes = 1 + b; } else { actual += ch; bytes += b; }
  }
  out.push(actual);
  return out.join('\r\n');
}
function plazoResto(l, regimen) {
  if (l.clase === 'aeat') return '15 días desde que te notifiquen la adjudicación (Agencia Tributaria).';
  if (l.clase === 'notarial') return '10 días hábiles desde la adjudicación (subasta notarial).';
  if (l.clase === 'judicial_voluntaria') return 'el que fije el edicto o el decreto que apruebe el remate: compruébalo antes de pujar.';
  if (/^judicial/.test(l.clase || '')) return regimen?.tipo === 'nuevo' ? '20 días hábiles desde el cierre si tu puja llega al 70 % del valor, sin que te lo notifiquen (LO 1/2025); si no llega, 20 días desde que se apruebe el remate.'
    : regimen?.tipo === 'anterior' ? '40 días desde que se apruebe el remate.' : '20 días hábiles desde el cierre si sigue la LO 1/2025, o 40 desde la aprobación del remate si es anterior: pregúntalo al juzgado.';
  return 'el que indique quien lleva la subasta: pregúntalo antes de pujar.';
}
function descargarIcs(l, regimen) {
  const fin = new Date(l.fin);
  if (!l.fin || isNaN(fin)) { toast('Esta subasta no tiene fecha de cierre'); return; }
  const ini = l.inicio ? new Date(l.inicio) : null, ahora = new Date();
  const lugar = [l.localidad, l.provincia].filter(Boolean).join(', ');
  const ref = `Subasta ${l.id}${l.n_lotes > 1 ? ' lote ' + l.lote : ''}${l.expediente ? ' · expediente ' + l.expediente : ''}`;
  const base = `${l.titulo}${lugar ? ' (' + lugar + ')' : ''}\n${ref}\nValor de subasta ${eur(l.valor)} · depósito ${eur(l.deposito)}\n${l.url}`;
  const evento = (clave, inicio, fin2, titulo, texto, avisos, diaEntero) => ['BEGIN:VEVENT', `UID:${clave}-${(l.uid || l.id).replace(/[^\w-]/g, '-')}@subastas-app`,
    `DTSTAMP:${icsFecha(ahora)}`, diaEntero ? `DTSTART;VALUE=DATE:${inicio}` : `DTSTART:${icsFecha(inicio)}`, diaEntero ? `DTEND;VALUE=DATE:${fin2}` : `DTEND:${icsFecha(fin2)}`,
    `SUMMARY:${icsTexto(titulo)}`, `DESCRIPTION:${icsTexto(texto)}`, ...(lugar ? [`LOCATION:${icsTexto(lugar)}`] : []), `URL:${l.url}`,
    ...avisos.flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTexto(titulo)}`, `TRIGGER:${t}`, 'END:VALARM']), 'END:VEVENT'];
  const manana = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() + 1), pasado = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() + 2);
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Subastas BOE//App//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...(ini && !isNaN(ini) && ini > ahora ? evento('abre', ini, new Date(+ini + 30 * 60e3), `Abre la subasta: ${l.titulo}`, base, ['-PT1H'], false) : []),
    ...evento('cierre', new Date(+fin - 30 * 60e3), fin, `Cierra la subasta: ${l.titulo}`,
      `${base}\n\nCierra a las ${fin.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.${l.prorroga_posible ? ' Si alguien puja en la última hora, el cierre se retrasa (como mucho 24 horas).' : ''}`, ['-P1D', '-PT2H'], false),
    ...evento('pago', icsDia(manana), icsDia(pasado), `Si ganas: pagar el resto (${l.titulo})`,
      `Plazo para pagar el resto del precio: ${plazoResto(l, regimen)}${l.cuenta ? '\nCuenta de consignaciones: ' + l.cuenta : ''}\n${ref}\n${l.url}`, ['PT9H'], true),
    'END:VCALENDAR'];
  entregarIcs(lineas.map(icsPlegar).join('\r\n') + '\r\n', `subasta-${l.id}${l.n_lotes > 1 ? '-lote-' + l.lote : ''}.ics`, `Subasta ${l.id}`);
}
function entregarIcs(ics, nombre, titulo) {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const fichero = typeof File === 'function' ? new File([ics], nombre, { type: 'text/calendar' }) : null;
  if (ios && navigator.standalone && fichero && navigator.canShare?.({ files: [fichero] })) {
    // Abierta desde la pantalla de inicio: no se puede salir a un data:, así que se comparte el archivo (Calendario o Archivos)
    navigator.share({ files: [fichero], title: titulo }).catch(() => {});
  } else if (ios) {
    location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);  // Safari en iPhone abre el calendario con «Añadir todo»
  } else {
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    toast('Abre el archivo descargado para añadirlo a tu calendario', 4000);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function seguimientoHtml(l) {
  const s = S.fases[l.uid] || {};
  return `<div class="tarjeta seguimiento"><h3>Seguimiento</h3>
    <label class="campo" style="margin:8px 0 0">Fase<select id="s-fase"><option value="">Sin seguimiento</option>${FASES.map(([k, t]) => `<option value="${k}" ${s.fase === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <div id="s-mas" ${s.fase ? '' : 'hidden'}><div class="fila" style="margin-top:10px;align-items:end">
      <label class="campo sp" style="margin:0">Próximo paso<input type="text" id="s-paso-txt" value="${esc(s.paso || '')}" placeholder="Llamar al juzgado, pedir nota simple…" autocomplete="off"></label>
      <label class="campo" style="margin:0">Para el<input type="date" id="s-fecha" value="${esc(s.fecha || '')}"></label></div>
      <p class="nota-peq" style="margin:8px 0 0">Lo ves todo junto en «Guardadas», por fases. Si la ganas, allí tienes los pasos que siguen y sus plazos.</p></div></div>`;
}
function filaSeguimiento(uid, s) {
  const l = porUid[uid], f = limpiaFoto(s.foto);
  const titulo = l?.titulo || f.titulo || uid, lugar = l ? [l.localidad, l.provincia].filter(Boolean).join(', ') : f.lugar;
  const fin = l?.fin || f.fin, vencido = s.fecha && s.fecha < hoyLocal() && !['ganada', 'perdida', 'descartada'].includes(s.fase);
  const destino = l ? `#${slug(uid)}` : esc(f.url || '#');
  const cerrada = fin && quedan(fin).h <= 0;
  return `<a class="fila-seg" href="${destino}" ${l ? '' : 'target="_blank" rel="noopener"'}><span class="sp"><b>${esc(titulo)}</b><small>${esc(lugar || '')}${fin ? ` · ${quedan(fin).h > 0 ? 'cierra' : 'cerró'} ${dia(fin)}` : ''}${l ? '' : ' · ya no está en los datos'}</small>
    ${s.paso || s.fecha ? `<small style="${vencido ? 'color:var(--mal)' : ''}">${s.paso ? esc(s.paso) : 'Próximo paso'}${s.fecha ? ` · ${diaLargo(s.fecha)}${vencido ? ' (pasado)' : ''}` : ''}</small>` : ''}</span></a>
    ${cerrada && ['preparada', 'pujada'].includes(s.fase) ? `<div class="acabo">¿Cómo acabó? <button type="button" class="chip" data-acabo="${esc(uid)}" data-fase="ganada">La gané</button><button type="button" class="chip" data-acabo="${esc(uid)}" data-fase="perdida">No la gané</button></div>` : ''}
    ${s.fase === 'ganada' ? trasGanarHtml(uid, s) : ''}`;
}
/* ---------- después de ganar: pasos y plazos (S.fases[uid].tras) ----------
   Plazos procesales (art. 130 y 133 LEC): cuentan desde el día siguiente y no cuentan sábados, domingos, del 24 de
   diciembre al 6 de enero, agosto ni festivos. Sólo se conocen los nacionales: sin los de tu comunidad y localidad el
   plazo real puede acabar uno o dos días más tarde, así que la fecha que se da es la segura. */
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
function pascua(a) {  // domingo de Pascua (algoritmo de Meeus para el calendario gregoriano)
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
  const i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), m = d % 4, n = (32 + 2 * f + 2 * k - i - m) % 7, o = Math.floor((b + 11 * i + 22 * n) / 451);
  const mes = Math.floor((i + n - 7 * o + 114) / 31), dia2 = (i + n - 7 * o + 114) % 31 + 1;
  return new Date(a, mes - 1, dia2);
}
const festivoNacional = d => {
  if (['1-1', '1-6', '5-1', '8-15', '10-12', '11-1', '12-6', '12-8', '12-25'].includes(`${d.getMonth() + 1}-${d.getDate()}`)) return true;
  const vs = pascua(d.getFullYear()); vs.setDate(vs.getDate() - 2);  // Viernes Santo
  return isoDe(vs) === isoDe(d);
};
const habilAdmin = d => d.getDay() !== 0 && d.getDay() !== 6 && !festivoNacional(d);
const habilJudicial = d => habilAdmin(d) && d.getMonth() !== 7 && !(d.getMonth() === 11 && d.getDate() >= 24) && !(d.getMonth() === 0 && d.getDate() <= 6);
function sumarHabiles(desde, n, habil) { const d = deIso(desde); for (let c = 0; c < n;) { d.setDate(d.getDate() + 1); if (habil(d)) c++; } return isoDe(d); }
function sumarMeses(desde, meses, habil = habilAdmin) {  // de fecha a fecha; si acaba en inhábil, el siguiente hábil
  const o = deIso(desde), d = new Date(o.getFullYear(), o.getMonth() + meses, o.getDate());
  if (d.getDate() !== o.getDate()) d.setDate(0);  // 31 de enero + 1 mes = 28/29 de febrero
  while (!habil(d)) d.setDate(d.getDate() + 1);
  return isoDe(d);
}
/* Los pasos según quién subasta. f: la foto o el lote; t: lo que has apuntado (puja, aprob, testimonio, hechos) */
function pasosTrasGanar(f, t) {
  const judicial = /^judicial/.test(f.clase || ''), aeat = f.clase === 'aeat' || f.clase === 'tributaria', notarial = f.clase === 'notarial';
  const voluntaria = f.clase === 'judicial_voluntaria';  // no se ejecuta ninguna deuda (art. 111 LJV): ni mandamiento de cancelación ni art. 675
  const puja = t.puja, cierre = f.fin && !isNaN(new Date(f.fin)) ? isoDe(new Date(f.fin)) : null, al70 = Number.isFinite(puja) && puja > 0 && f.valor > 0 ? puja >= f.valor * .7 : null;
  const pasos = [];
  // 1. pagar el resto
  let pago = null, pagoTxt;
  if (voluntaria) pagoTxt = 'En el plazo que fijen el edicto o el decreto que aprueba el remate (subasta voluntaria): apúntalo en «Próximo paso». Si no pagas a tiempo, pierdes el depósito.';
  else if (judicial) {
    const seguro = f.regimen === 'nuevo' || f.regimen === 'anterior', duda = seguro ? '' : ' No se sabe si el procedimiento es anterior a la LO 1/2025 (entonces serían 40 días desde que se aprueba el remate): la fecha que se da es la más corta, pregúntalo al juzgado.';
    if (f.regimen === 'anterior') { pago = t.aprob ? sumarHabiles(t.aprob, 40, habilJudicial) : null; pagoTxt = '40 días hábiles desde que te notifican que se aprueba el remate (régimen anterior a la LO 1/2025).'; }
    else if (al70 && cierre) { pago = sumarHabiles(cierre, 20, habilJudicial); pagoTxt = 'Tu puja llega al 70 % del valor: 20 días hábiles desde el cierre, sin esperar a que te lo notifiquen (LO 1/2025).' + duda; }
    else if (al70 == null && cierre) { pago = sumarHabiles(cierre, 20, habilJudicial); pagoTxt = 'No has apuntado lo que pujaste: se da el plazo más corto, 20 días hábiles desde el cierre (es el tuyo si tu puja llega al 70 % del valor, LO 1/2025). Si no llega, son 20 días desde que te notifican que se aprueba el remate.' + duda; }
    else { pago = t.aprob ? sumarHabiles(t.aprob, 20, habilJudicial) : null; pagoTxt = `${al70 === false ? 'Tu puja no llega al 70 %: ' : ''}20 días hábiles desde que te notifican que se aprueba el remate.` + duda; }
    pagoTxt += ` Se ingresa en la cuenta de consignaciones del juzgado${f.cuenta ? ` (${esc(f.cuenta)})` : ''} y se presenta el justificante. Si no pagas a tiempo, pierdes el depósito.`;
  } else if (aeat) {
    pago = t.aprob ? sumarHabiles(t.aprob, 15, habilAdmin) : null;
    pagoTxt = '15 días hábiles desde que te notifican la adjudicación (Reglamento General de Recaudación). Si no pagas, pierdes el depósito.';
  } else if (notarial) {
    pago = t.aprob ? sumarHabiles(t.aprob, 10, habilAdmin) : null;
    pagoTxt = '10 días hábiles desde la adjudicación, en la cuenta que indique el notario.';
  } else pagoTxt = 'En el plazo que fijen las condiciones de la subasta (suele ser corto): míralo en el anuncio y apunta la fecha en «Próximo paso».';
  pasos.push({ k: 'pago', que: 'Pagar el resto del precio', txt: pagoTxt, fecha: pago, falta: !pago && ((judicial && !voluntaria) || aeat || notarial) ? 'Apunta la fecha de la notificación para calcular el plazo.' : '' });
  // 2. el título
  pasos.push({ k: 'titulo', que: judicial ? 'Recoger el decreto de adjudicación y el testimonio' : aeat ? 'Recoger la certificación del acta de adjudicación' : 'Firmar la escritura o recoger el título',
    txt: voluntaria ? 'El juzgado aprueba el remate por decreto al acabar la subasta; tras pagar, pide el testimonio del decreto de adjudicación (tu título para el Registro). Al no ejecutarse ninguna deuda, la subasta no cancela las cargas que tenga la finca: compruébalas en la nota simple.'
      : judicial ? 'Tras pagar, el juzgado dicta el decreto de adjudicación. Pide el testimonio (tu título para el Registro) y el mandamiento de cancelación de las cargas posteriores.'
      : aeat ? 'Hacienda te da la certificación del acta de adjudicación, que sirve de título para el Registro, y el mandamiento de cancelación de las cargas posteriores.'
      : 'Con quien lleve la subasta: es el documento que luego se inscribe en el Registro.' });
  // 3. ITP
  const itp = t.testimonio ? sumarMeses(t.testimonio, 1) : null;
  pasos.push({ k: 'itp', que: `Pagar el ITP${(['País Vasco', 'Navarra'].includes(f.ccaa) || ['Gipuzkoa', 'Bizkaia', 'Araba/Álava', 'Navarra'].some(x => (f.lugar || '').includes(x))) ? ' en la Hacienda foral' : ''}`, fecha: itp,
    txt: 'Desde la fecha del decreto o la certificación. En muchas comunidades el plazo es de 30 días hábiles y en otras de un mes: la fecha que se da es la de un mes, la más prudente. Se paga con el modelo de tu comunidad (el 600 en muchas).',
    falta: itp ? '' : 'Apunta la fecha del decreto o la certificación para calcular el plazo.' });
  // 4. Registro
  pasos.push({ k: 'registro', que: 'Inscribir en el Registro de la Propiedad', txt: 'No tiene plazo, pero hasta que lo inscribas no queda a tu nombre frente a terceros: lleva el título, el justificante del ITP y, si te lo han dado, el mandamiento de cancelación de cargas en cuanto pagues el impuesto.' });
  // 5. posesión
  if (voluntaria) pasos.push({ k: 'posesion', que: 'Pedir la entrega de la casa', txt: 'Pídesela a quien lleva el expediente. En una subasta voluntaria no está previsto el lanzamiento del art. 675 LEC, que es para las ejecuciones: si está ocupada, consulta a un abogado.' });
  else if (judicial) pasos.push({ k: 'posesion', que: f.ocupada ? 'Pedir el lanzamiento de los ocupantes' : 'Pedir que te den la posesión', fecha: f.ocupada && t.testimonio ? sumarMeses(t.testimonio, 12, () => true) : null,
    txt: f.ocupada ? 'Al mismo juzgado, en el plazo de un año desde que adquieres (art. 675 LEC). Pasado ese plazo tendrías que ir a un juicio nuevo.' : 'Pídeselo al juzgado si no te dan las llaves al recoger el decreto (art. 675 LEC).',
    falta: f.ocupada && !t.testimonio ? 'Apunta la fecha del decreto para calcular el año.' : '' });
  else pasos.push({ k: 'posesion', que: 'Tomar posesión', txt: f.ocupada ? 'Quien subasta no suele desalojar: si está ocupada, tendrás que reclamar la posesión por tu cuenta (con abogado).' : 'Pide las llaves a quien lleva la subasta.' });
  // 6. lo demás
  pasos.push({ k: 'comunidad', que: 'Comunidad, IBI, suministros y plusvalía', txt: 'Avisa al administrador de la comunidad (respondes de las cuotas del año en curso y de los tres anteriores), cambia a tu nombre el IBI y los suministros, y pregunta en el ayuntamiento por la plusvalía municipal: en una venta forzosa normalmente la paga el deudor.' });
  return pasos;
}
const fechaValida = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && isoDe(deIso(x)) === x ? x : null;
const minus = t => t ? t[0].toLowerCase() + t.slice(1) : '';
const trasDe = uid => {  // lo que has apuntado tras ganar, saneado (puede venir de una copia cargada)
  const t = S.fases[uid]?.tras;
  if (!esObj(t)) return {};
  return { puja: Number.isFinite(t.puja) && t.puja > 0 ? t.puja : null, aprob: fechaValida(t.aprob), testimonio: fechaValida(t.testimonio),
    hechos: esObj(t.hechos) ? Object.fromEntries(Object.entries(t.hechos).filter(([, v]) => v === true)) : {} };
};
function trasGanarHtml(uid, s) {
  const f = fotoDe(uid, s), t = trasDe(uid);
  const pasos = pasosTrasGanar(f, t), hoy = hoyLocal(), hechos = t.hechos || {};
  const pendientes = pasos.filter(p => !hechos[p.k]);
  const proximo = pendientes.filter(p => p.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const judicial = /^judicial/.test(f.clase || '');
  const antes = document.querySelector(`details[data-tras="${CSS.escape(uid)}"]`);  // al repintar, abierto o cerrado como estaba
  const abierta = antes ? antes.open : pendientes.length > 0;
  return `<details class="tras" data-tras="${esc(uid)}" ${abierta ? 'open' : ''}><summary>Pasos tras ganar · ${pasos.length - pendientes.length} de ${pasos.length} hechos${proximo ? ` · <span style="color:${proximo.fecha < hoy ? 'var(--mal)' : 'inherit'}">${esc(minus(proximo.que))}: ${dia(proximo.fecha)}</span>` : ''}</summary>
    <div class="fila" style="flex-wrap:wrap;margin-top:8px">
      <label class="campo" style="margin:0;min-width:120px">Lo que pujaste<input type="text" inputmode="decimal" data-tras-campo="puja" value="${t.puja != null ? enCampo(t.puja) : ''}" placeholder="${f.puja > 0 ? `calculadora: ${num(f.puja)}` : '€'}"></label>
      <label class="campo" style="margin:0">${judicial ? 'Te notifican que se aprueba el remate' : 'Te notifican la adjudicación'}<input type="date" data-tras-campo="aprob" value="${esc(t.aprob || '')}"></label>
      <label class="campo" style="margin:0">${judicial ? 'Fecha del decreto de adjudicación' : 'Fecha del título (certificación o escritura)'}<input type="date" data-tras-campo="testimonio" value="${esc(t.testimonio || '')}"></label></div>
    <ol class="pasos-tras">${pasos.map(p => `<li class="${hechos[p.k] ? 'hecho' : ''}"><label><input type="checkbox" data-tras-hecho="${p.k}" ${hechos[p.k] ? 'checked' : ''}> <b>${esc(p.que)}</b>${p.fecha ? ` <span class="${!hechos[p.k] && p.fecha < hoy ? 'vencido' : 'plazo'}">hasta el ${diaLargo(p.fecha)}${!hechos[p.k] && p.fecha < hoy ? ' (pasado)' : ''}</span>` : ''}</label>
      <p class="nota-peq">${p.txt}${p.falta ? ` <i>${esc(p.falta)}</i>` : ''}</p></li>`).join('')}</ol>
    <p class="nota-peq">Las fechas no cuentan los festivos de tu comunidad ni de tu localidad: el plazo real puede acabar uno o dos días después, nunca antes. Confírmalas con el juzgado o con quien lleve la subasta.</p>
    <div class="fila"><button type="button" class="boton sp" data-tras-cal="${esc(uid)}">Al calendario</button></div>
    ${ESCRITOS.some(x => !x.antes && x.para(f)) ? `<h4 style="margin:14px 0 4px">Borradores de escritos</h4>
    <div class="fila" style="flex-wrap:wrap">${ESCRITOS.filter(x => !x.antes && x.para(f)).map(x => `<button type="button" class="boton sp" data-escrito="${x.k}" data-uid="${esc(uid)}">${esc(x.boton)}</button>`).join('')}</div>
    <p class="nota-peq">Salen rellenos con los datos de la subasta y lo que has apuntado arriba; lo que va [ENTRE CORCHETES] lo pones tú. No son asesoramiento legal: revísalos antes de presentarlos.</p>` : ''}</details>`;
}
/* ---------- borradores de escritos tras ganar ----------
   Datos públicos del anuncio (juzgado, expediente, cuenta, descripción, finca) y lo apuntado en «Pasos tras ganar».
   Lo personal (nombre, DNI, domicilio) va [ENTRE CORCHETES]: no se guarda en ningún sitio. */
const ESCRITOS = [
  // en la voluntaria (art. 111 LJV) no hay gravamen ejecutado que cancelar ni lanzamiento del art. 675: no son para ella
  { k: 'pago', boton: 'Pagar el resto y pedir el decreto', titulo: 'Escrito: consignación del resto del precio, decreto, testimonio y mandamiento', para: f => f.clase === 'judicial_apremio' },
  { k: 'posesion', boton: 'Pedir la posesión', titulo: 'Escrito: entrega de la posesión (art. 675 LEC)', para: f => f.clase === 'judicial_apremio' },
  { k: 'certif', boton: 'Pedir la certificación y el mandamiento', titulo: 'Escrito: certificación del acta de adjudicación y mandamiento de cancelación', para: f => !/^judicial|notarial|concursal/.test(f.clase || '') && !!f.clase },
  // antes de pujar (desde «Cómo seguir» de la ficha; no hace falta seguirla)
  { k: 'visita', antes: true, boton: 'Escrito para pedir la visita', titulo: 'Escrito: solicitud para inspeccionar el inmueble (art. 669.3 LEC)', para: f => f.clase === 'judicial_apremio' },
];
const eurTxt = x => { if (!Number.isFinite(x)) return '[IMPORTE] euros'; const [e, d] = Math.abs(x).toFixed(2).split('.'); return (x < 0 ? '-' : '') + e.replace(/\B(?=(\d{3})+$)/g, '.') + ',' + d + ' euros'; };
const fechaTxt = iso => { if (!iso) return '[FECHA]'; const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? deIso(iso) : new Date(iso); return isNaN(d) ? '[FECHA]' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); };
function textoEscrito(uid, k) {
  const s = S.fases[uid] || {}, f = fotoDe(uid, s), t = trasDe(uid);
  const subasta = `${f.id || '[IDENTIFICADOR DE LA SUBASTA]'}${f.lote ? `, lote ${f.lote}` : ''}`;
  const organo = f.autoridad || '[JUZGADO U OFICINA QUE LLEVA LA SUBASTA]';
  const bien = f.bien ? `«${f.bien.trim().replace(/\s+/g, ' ')}»` : '[DESCRIPCIÓN DEL INMUEBLE]';
  const reg = [f.finca && `finca registral ${f.finca}`, f.registro && `del ${f.registro}`, f.idufir && `IDUFIR ${f.idufir}`].filter(Boolean).join(', ');
  const yo = `D./D.ª [NOMBRE Y APELLIDOS], mayor de edad, con DNI [NÚMERO] y domicilio a efectos de notificaciones en [DOMICILIO], teléfono [TELÉFONO] y correo electrónico [CORREO]`;
  const lugarFecha = `En [LUGAR], a ${new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}.\n\n\n[FIRMA]`;
  const cab = `${organo.toUpperCase()}\n${f.expediente ? `Procedimiento: ${f.expediente}\n` : 'Procedimiento: [NÚMERO DE PROCEDIMIENTO]\n'}Subasta: ${subasta} (Portal de Subastas de la Agencia Estatal Boletín Oficial del Estado)\n\n`;
  const resto = Number.isFinite(t.puja) && Number.isFinite(f.deposito) && t.puja > f.deposito ? t.puja - f.deposito : null;
  if (k === 'visita') return `${cab}${yo}, como persona interesada en participar en la subasta indicada, ante ${f.autoridad ? 'esa oficina judicial' : 'el Juzgado'} comparezco y, como mejor proceda en Derecho, DIGO:

PRIMERO.- Que estoy interesado/a en participar en la subasta electrónica ${subasta}, cuyo periodo de pujas termina el ${fechaTxt(f.fin)}, del siguiente bien: ${bien}${reg ? ` (${reg})` : ''}.

SEGUNDO.- Que el artículo 669.3 de la Ley de Enjuiciamiento Civil permite a cualquier interesado en la subasta solicitar del tribunal, durante el periodo de licitación, inspeccionar el inmueble, para lo cual se comunicará la solicitud a quien esté en su posesión, pidiéndole su consentimiento. Si quien lo posee es el ejecutado, o quien lo ocupa a su instancia, y presta su colaboración, el ejecutado puede pedir una reducción de su deuda de hasta el 2 % del valor por el que se adjudique el bien, conforme al mismo artículo.

Por lo expuesto,

SOLICITO: Que se tenga por presentado este escrito y, conforme al artículo 669.3 de la Ley de Enjuiciamiento Civil, se comunique a quien esté en la posesión del inmueble mi solicitud de inspeccionarlo, recabando su consentimiento, y, si lo presta, se me indiquen el día, la hora y la forma de la visita, que puede ser en cualquier momento antes del cierre de la subasta. Para coordinarla, se me puede contactar en el teléfono y el correo indicados.

${lugarFecha}`;
  if (k === 'pago') return `${cab}${yo}, como mejor postor de la subasta indicada, ante ${f.autoridad ? 'esa oficina judicial' : 'el Juzgado'} comparezco y, como mejor proceda en Derecho, DIGO:

PRIMERO.- Que en la subasta electrónica ${subasta}, concluida el ${fechaTxt(f.fin)}, he resultado mejor postor, con una puja de ${eurTxt(t.puja)}, del siguiente bien: ${bien}${reg ? ` (${reg})` : ''}.

SEGUNDO.- Que, conforme al artículo 670 de la Ley de Enjuiciamiento Civil, con fecha [FECHA DEL INGRESO] he ingresado en la Cuenta de Depósitos y Consignaciones de ${f.autoridad ? 'esa oficina judicial' : 'este Juzgado'}${f.cuenta ? ` (${f.cuenta})` : ' ([CUENTA DE CONSIGNACIONES])'} la cantidad de ${eurTxt(resto)}, diferencia entre el depósito constituido para participar en la subasta (${eurTxt(f.deposito)}) y el precio total del remate. Se acompaña el justificante del ingreso como documento número 1.

Por lo expuesto,

SOLICITO: Que se tenga por presentado este escrito con el documento que lo acompaña, por consignado el resto del precio del remate y, previos los trámites oportunos:
1.º Se dicte decreto de adjudicación a mi favor del bien indicado.
2.º Se me expida testimonio del decreto de adjudicación, con los requisitos y menciones del artículo 674 de la Ley de Enjuiciamiento Civil, como título bastante para su inscripción en el Registro de la Propiedad.
3.º Se expida mandamiento de cancelación de la anotación o inscripción del gravamen que ha originado la subasta y de todas las inscripciones y anotaciones posteriores, incluso las que se hubieran verificado después de expedida la certificación de dominio y cargas (artículo 674.2 de la Ley de Enjuiciamiento Civil).
4.º Se me tenga por designado el domicilio y los medios de contacto indicados para las notificaciones de este procedimiento.

${lugarFecha}`;
  if (k === 'posesion') return `${cab}${yo}, como adjudicatario/a del bien que se indica, ante ${f.autoridad ? 'esa oficina judicial' : 'el Juzgado'} comparezco y, como mejor proceda en Derecho, DIGO:

PRIMERO.- Que por decreto de fecha ${fechaTxt(t.testimonio)} se me adjudicó, en la subasta ${subasta}, el siguiente bien: ${bien}${reg ? ` (${reg})` : ''}.

SEGUNDO.- Que, a día de hoy, no se me ha entregado la posesión del inmueble. [ELIGE UNA Y BORRA LAS DEMÁS: «El inmueble no se halla ocupado.» / «El inmueble lo ocupa el propio ejecutado y quienes de él dependen.» / «El inmueble se encuentra ocupado por [QUIÉNES, SI SE SABE], que a juicio de esta parte no tienen título suficiente para permanecer en él.»]

[SÓLO SI ESTÁ OCUPADO:] TERCERO.- Que esta solicitud se presenta dentro del plazo de un año desde la adquisición previsto en el artículo 675.2 de la Ley de Enjuiciamiento Civil.

Por lo expuesto,

SOLICITO: Que se tenga por presentado este escrito y, conforme al artículo 675 de la Ley de Enjuiciamiento Civil, se me ponga en posesión del inmueble adjudicado, señalando día y hora para la diligencia de entrega de la posesión y de las llaves. [SÓLO SI ESTÁ OCUPADO, AÑADE LO QUE CORRESPONDA: «Y que se acuerde el lanzamiento del ejecutado y de quienes de él dependan.» / «Y que se dé traslado a los ocupantes indicados y, previos los trámites de ese artículo, se acuerde el lanzamiento de quienes puedan considerarse ocupantes de mero hecho o sin título suficiente.»]

${lugarFecha}`;
  return `${cab}${yo}, como adjudicatario/a del bien que se indica, comparezco y DIGO:

PRIMERO.- Que en la subasta ${subasta}, concluida el ${fechaTxt(f.fin)}, se me ha adjudicado el siguiente bien: ${bien}${reg ? ` (${reg})` : ''}, por ${eurTxt(t.puja)}.

SEGUNDO.- Que con fecha [FECHA DEL PAGO] he pagado el resto del precio de adjudicación, como acredita el justificante que se acompaña como documento número 1.

Por lo expuesto,

SOLICITO: Que se me expida la certificación del acta de adjudicación del bien, como título para su inscripción en el Registro de la Propiedad, y el mandamiento de cancelación de las cargas posteriores al derecho que ha originado la subasta, así como que se me indique cómo y cuándo se me entrega la posesión.

${lugarFecha}`;
}
async function hojaEscrito(uid, k) {
  const x = ESCRITOS.find(e => e.k === k); if (!x || (!x.antes && !S.fases[uid])) return;
  const l = porUid[uid];
  if (l && !l._completa && l.detalle) {  // el juzgado, el expediente y la cuenta están en la ficha completa
    try { await asegurarDetalle(l); } catch { /* sin conexión: lo que haya en la foto guardada */ }
  }
  if (l?._completa && S.fases[uid]) { S.fases[uid].foto = fotoDe(uid, S.fases[uid]); guardar(); }  // para cuando ya no esté en los datos
  const f = fotoDe(uid, S.fases[uid]), nombre = `escrito-${k}-${(f.id || uid).replace(/[^\w-]/g, '-')}.txt`;
  const h = document.createElement('div');
  h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-label', x.titulo);
  h.innerHTML = `<div style="max-height:92vh;overflow:auto"><h3 style="font-size:19px;margin-bottom:6px">${esc(x.titulo)}</h3>
    <p class="nota-peq" style="margin-top:0">${x.antes ? `Rellena lo que va [ENTRE CORCHETES] y revisa el resto: puedes escribir aquí mismo. Es un borrador orientativo, no asesoramiento legal. Preséntalo cuanto antes: el juzgado tiene que pedir permiso a quien ocupe el piso, y si no lo da no se puede entrar. Para esta petición no suele hacer falta abogado ni procurador, pero confírmalo con la oficina. Se presenta en el registro del juzgado o por la sede judicial electrónica de su comunidad (o la estatal, si no tiene), con tu certificado o Cl@ve; pregunta también en ${esc(f.autoridad || 'la oficina')} si lo aceptan por correo electrónico.` : `Rellena lo que va [ENTRE CORCHETES] y revisa el resto: puedes escribir aquí mismo. Es un borrador orientativo, no asesoramiento legal. Muchos juzgados aceptan estos escritos del adjudicatario sin abogado ni procurador, pero otros los piden (sobre todo si hay que desalojar a alguien y se celebra una vista): pregúntalo en ${esc(f.autoridad || 'el juzgado')}. Se presenta en su registro o por la sede judicial electrónica de la comunidad del juzgado (o la estatal, si no tiene), con tu certificado o Cl@ve.`}</p>
    <textarea style="min-height:46vh;font-family:inherit" aria-label="Texto del escrito"></textarea>
    <div class="fila" style="flex-wrap:wrap;margin-top:10px"><button type="button" class="boton prim sp" data-h="copiar">Copiar</button>${navigator.share ? '<button type="button" class="boton sp" data-h="compartir">Compartir</button>' : ''}<button type="button" class="boton sp" data-h="bajar">Guardar archivo</button><button type="button" class="boton sp" data-h="cerrar">Cerrar</button></div></div>`;
  const ta = $('textarea', h);
  ta.value = textoEscrito(uid, k);
  h.addEventListener('click', async e => {
    const b = e.target.closest('[data-h]');
    if (e.target === h || b?.dataset.h === 'cerrar') { h.remove(); return; }
    if (!b) return;
    if (b.dataset.h === 'copiar') copiar(ta.value, 'Escrito copiado');
    else if (b.dataset.h === 'compartir') navigator.share({ title: x.titulo, text: ta.value }).catch(() => {});
    else {
      const texto = '\ufeff' + ta.value.replace(/\n/g, '\r\n');
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const fichero = typeof File === 'function' ? new File([texto], nombre, { type: 'text/plain' }) : null;
      if (ios && fichero && navigator.canShare?.({ files: [fichero] })) { navigator.share({ files: [fichero], title: x.titulo }).catch(() => {}); return; }  // desde el icono no se descarga
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
      a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  });
  document.body.appendChild(h);
}
/* ---------- hoja de puja: una página con lo que hace falta tener delante para pujar ----------
   Se dibuja siempre en claro (es para imprimir) y con datos de la ficha y de lo que tú has apuntado en este navegador. */
const juevesSanto = d => { const j = pascua(d.getFullYear()); j.setDate(j.getDate() - 3); return isoDe(j) === isoDe(d); };
const habilBanco = d => habilAdmin(d) && !juevesSanto(d);  // como motor/vigilancia.py: festivos nacionales y Jueves Santo
function habilAntes(d, n = 1) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); while (n > 0) { d.setDate(d.getDate() - 1); if (habilBanco(d)) n--; } return d; }
function diaDeposito(fin) {  // el último día hábil antes del cierre (el depósito tarda: mejor que esté hecho ese día)
  const f = fin ? new Date(fin) : null;
  return f && !isNaN(f) ? habilAntes(f) : null;
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function hojaPujaHtml(l, coste) {
  const uid = l.uid, cd = l.cargas_doc || {}, reg = regimenLO(l), mia = S.calc[uid]?.puja;
  const deuda = l.deuda_lote ?? (l.n_lotes === 1 ? l.deuda : null);
  const v = mia > 0 ? evaluarPuja(l, mia) : null, c = mia > 0 && coste ? coste(mia) : null;
  const dep = diaDeposito(l.fin), ce = cd.contacto_edicto || null, ct = l.autoridad_contacto || {};
  const telBonito = t => String(t).replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
  const fila = (k, val) => val ? `<tr><th>${esc(k)}</th><td>${val}</td></tr>` : '';
  const p = x => l.valor ? Math.ceil(l.valor * x / 100 - 1e-6) : null;
  const pts = (l.riesgos?.puntos || []).filter(x => x.nivel === 'preocupa' || x.nivel === 'comprobar').slice(0, 8);
  const cargas = (cd.hallazgos || []).slice(0, 8);
  const checks = ['Leer la certificación de cargas o pedir una nota simple', 'Preguntar al juzgado si está ocupada', 'Ver el edificio y la zona por fuera', 'Preguntar a la comunidad por cuotas pendientes',
    l.ccaa === 'Navarra' ? 'Pedir al ayuntamiento si hay contribución territorial pendiente' : 'Pedir al ayuntamiento el certificado de IBI', 'Tener el dinero del depósito y del resto preparado', 'Darme de alta en el portal con Cl@ve o certificado'];
  const hechos = S.checks[uid] || [];
  const plazo = plazoResto(l, reg).replace(/\.$/, '');
  const nota = (S.notas[uid] || '').trim();
  return `<div class="hp-cab"><b>Hoja de puja</b><span>${esc(l.id)}${l.n_lotes > 1 ? ' · lote ' + l.lote : ''}</span></div>
    <h2>${esc(l.titulo)}</h2><p class="hp-lugar">${esc([l.direccion, l.localidad, l.provincia].filter(Boolean).join(' · '))}</p>
    <div class="hp-dos"><table>
      ${fila('Cierra', l.fin ? esc(fecha(l.fin)) : '—')}
      ${fila('Valor de subasta', eur(l.valor))}
      ${fila(reg.tipo === 'nuevo' ? '50 % · 70 %' : 'Más del 50 % · 70 %', l.valor ? `${eur(reg.tipo === 'nuevo' ? p(50) : Math.floor(l.valor / 2 + 1e-6) + 1)} · ${eur(p(70))}` : '')}
      ${fila('Depósito', l.deposito ? `<b>${eur(l.deposito)}</b>${dep ? `<br>hazlo como tarde el ${DIAS[dep.getDay()]} ${dep.getDate()}/${dep.getMonth() + 1}` : ''}` : '')}
      ${fila('Lo reclamado', deuda ? `${eur(deuda)}${cd.intereses_costas ? ` + ${eur(cd.intereses_costas)} de intereses y costas` : ''}` : '')}
      ${fila('Reglas', reg.tipo === 'nuevo' ? 'LO 1/2025' : reg.tipo === 'anterior' ? 'anteriores a la LO 1/2025' : 'no se sabe')}
      ${fila('Si ganas, pagas el resto en', plazo)}
      ${fila('Cuenta de consignaciones', l.cuenta ? esc(l.cuenta) : '')}
    </table><table>
      ${fila('Tu tope', mia > 0 ? `<b>${eur(mia)}</b> (${pctTxt(mia / l.valor * 100)} %)` : '<i>sin apuntar en la calculadora</i>')}
      ${fila('¿Se aprueba?', v ? esc(v.titulo) : '')}
      ${fila('Te cuesta en total', c ? eur(c.total) : '')}
      ${fila('Precio probable', PARECIDAS[uid]?.e50 != null ? `${eur(PARECIDAS[uid].e50)} (${eur(PARECIDAS[uid].e25)} – ${eur(PARECIDAS[uid].e75)})` : '')}
      ${fila('Juzgado', esc(l.autoridad || '—'))}
      ${fila('Teléfonos', [...(ce?.telefonos || []).map(t => 'oficina ' + telBonito(t)), ct['Teléfono'] ? esc(telBonito(String(ct['Teléfono']).replace(/\s/g, ''))) : ''].filter(Boolean).join(' · '))}
      ${fila('Correo', esc(ce?.correo || ct['Correo electrónico'] || ''))}
      ${fila('Expediente', esc(l.expediente || ''))}
    </table></div>
    ${cargas.length ? `<h3>Cargas que menciona ${cd.fuente === 'nota' ? 'tu nota simple' : 'la certificación'}</h3><ul>${cargas.map(h => `<li>${esc(h.nombre)}${h.importe ? ' · ' + eur(h.importe) : ''}${h.fecha ? ' · ' + esc(h.fecha.split('-').reverse().join('/')) : ''}${h.ejecutada ? ' · la que se ejecuta' : ''}</li>`).join('')}</ul>` : ''}
    ${pts.length ? `<h3>Para comprobar</h3><ul>${pts.map(x => `<li><b>${esc(x.titulo)}</b></li>`).join('')}</ul>` : ''}
    <h3>Antes de pujar</h3><ul class="hp-check">${checks.map((t, i) => `<li>${hechos.includes(i) ? '☑' : '☐'} ${esc(t)}</li>`).join('')}</ul>
    ${nota ? `<h3>Tus notas</h3><p class="hp-nota">${esc(nota.slice(0, 900))}${nota.length > 900 ? '…' : ''}</p>` : ''}
    <p class="hp-pie">Hecha el ${new Date().toLocaleDateString('es-ES')} con los datos del Portal de Subastas (${fechaDatos()}) y lo que has apuntado. El día límite del depósito sólo cuenta los festivos nacionales y el Jueves Santo. Compruébalo todo antes de pujar: no es asesoramiento legal.</p>`;
}
function abrirHojaPuja(l, coste) {
  $('#hoja-puja-dlg')?.remove();
  const h = document.createElement('div');
  h.id = 'hoja-puja-dlg'; h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-label', 'Hoja de puja');
  h.innerHTML = `<div class="hp-marco"><div id="hoja-puja" class="hp">${hojaPujaHtml(l, coste)}</div>
    <div class="fila no-imp" style="flex-wrap:wrap;margin-top:10px"><button type="button" class="boton prim sp" data-h="imprimir">Imprimir o PDF</button>${navigator.share ? '<button type="button" class="boton sp" data-h="compartir">Compartir texto</button>' : '<button type="button" class="boton sp" data-h="copiar">Copiar texto</button>'}<button type="button" class="boton sp" data-h="cerrar">Cerrar</button></div></div>`;
  const texto = () => $('#hoja-puja', h).innerText.replace(/\n{3,}/g, '\n\n');
  h.addEventListener('click', e => {
    const b = e.target.closest('[data-h]');
    if (e.target === h || b?.dataset.h === 'cerrar') { h.remove(); return; }
    if (!b) return;
    if (b.dataset.h === 'copiar') copiar(texto(), 'Hoja copiada');
    else if (b.dataset.h === 'compartir') navigator.share({ title: 'Hoja de puja ' + l.id, text: texto() }).catch(() => {});
    else if (imprimeMal()) pdfFicha(l, { sel: '#hoja-puja', nombre: `Hoja de puja ${l.id}${l.n_lotes > 1 ? ' lote ' + l.lote : ''}.pdf`,
      alClonar: doc => doc.documentElement.classList.add('imprime-hoja') });  // las mismas reglas que al imprimir
    else {
      document.documentElement.classList.add('imprime-hoja');
      const fuera = () => { document.documentElement.classList.remove('imprime-hoja'); removeEventListener('afterprint', fuera); };
      addEventListener('afterprint', fuera);
      window.print();
      setTimeout(fuera, 1500);  // algún navegador no avisa al terminar
    }
  });
  document.body.appendChild(h);
  $('[data-h="imprimir"]', h).focus();
}

/* ---------- cómo acabaron tus subastas (Guardadas) ----------
   De las que sigues (favoritas, por fases o con una puja apuntada) se guarda el resultado del mercado cuando cierran y,
   mientras están abiertas, el precio probable: así se ve si la app acertó y si tu puja habría sido la más alta. */
const misUids = () => [...new Set([...S.favs, ...Object.keys(S.fases), ...Object.keys(S.calc).filter(u => S.calc[u]?.puja > 0)])];
const filaMercado = (filas, uid) => {
  const [id, n] = String(uid).split('|'), lote = porUid[uid]?.n_lotes > 1 || S.fases[uid]?.foto?.lote ? n : null;
  return filas.find(f => f.id === id && (f.lote == null || String(f.lote) === String(lote ?? n)));
};
async function pintarCierres() {
  const caja = $('#g-cierres'); if (!caja) return;
  const m = await cargarMercado();
  if ($('#g-cierres') !== caja || m.error) return;
  let cambio = false;
  const ahora = new Date().toISOString();
  const FINAL = ['concluida', 'desierta', 'cancelada'];  // una suspendida puede reanudarse: no se apunta
  for (const u of misUids()) {
    const l = porUid[u];
    if (l && !cerrada(l)) {  // abierta (o reanudada): el precio probable de hoy (el último antes de cerrar es el que vale)
      if (S.cierres[u]) { delete S.cierres[u]; cambio = true; }
      const pp = l.valor ? precioProbable(l, m.filas) : null;
      if (pp?.e50 != null && S.pp[u]?.e50 !== pp.e50) { S.pp[u] = { e25: pp.e25, e50: pp.e50, e75: pp.e75, t: ahora }; cambio = true; }
      continue;
    }
    const f = filaMercado(m.filas, u);
    if (f && FINAL.includes(f.estado) && (!S.cierres[u] || S.cierres[u].estado !== f.estado || S.cierres[u].puja !== (Number.isFinite(f.puja) ? f.puja : null))) {
      S.cierres[u] = { estado: f.estado, puja: Number.isFinite(f.puja) ? f.puja : null, sin_pujas: f.sin_pujas === true, valor: Number.isFinite(f.valor) ? f.valor : null,
        fin: f.fin || null, titulo: (l?.titulo || fotoDe(u, S.fases[u]).titulo || `${f.tipo || 'Inmueble'} en ${f.loc || '—'}`).slice(0, 120), t: ahora };
      cambio = true;
    }
  }
  if (cambio) guardar();
  const xs = Object.entries(S.cierres).sort((a, b) => (b[1].fin || '').localeCompare(a[1].fin || ''));
  if (!xs.length) { caja.innerHTML = ''; return; }
  let dentro = 0, conRango = 0;
  const filas = xs.slice(0, 30).map(([u, c]) => {
    const mia = S.calc[u]?.puja, pp = S.pp[u];
    const res = c.estado !== 'concluida' ? (c.estado === 'desierta' ? 'Desierta: sin pujas' : `${c.estado[0].toUpperCase()}${c.estado.slice(1)}`)
      : c.puja ? `Puja máxima <b>${eur(c.puja)}</b>${c.valor ? ` (${pctTxt(c.puja / c.valor * 100)} % del valor)` : ''}`
      : c.sin_pujas ? 'Sin pujas' : 'Pujas secretas: el portal no publica la más alta';
    let tuya = '';
    if (mia > 0 && c.estado === 'concluida' && (c.puja || c.sin_pujas)) {
      tuya = c.sin_pujas || mia > c.puja ? `Tu puja apuntada (${eur(mia)}) habría sido la más alta.` : `Tu puja apuntada (${eur(mia)}) se habría quedado ${eur(c.puja - mia)} por debajo.`;
    }
    let acierto = '';
    if (pp && c.estado === 'concluida' && c.puja) {
      conRango++;
      const en = c.puja >= pp.e25 && c.puja <= pp.e75; if (en) dentro++;
      acierto = `La app estimaba ${eur(pp.e50)} (${eur(pp.e25)} – ${eur(pp.e75)}): ${en ? 'dentro del rango' : c.puja > pp.e75 ? 'acabó más alta' : 'acabó más baja'}.`;
    }
    return `<div class="tarjeta" style="padding:10px 12px"><b>${esc(c.titulo)}</b><br><small class="nota-peq">${c.fin ? 'Cerró el ' + esc(diaLargo(c.fin)) + ' · ' : ''}${esc(u.split('|')[0])}</small>
      <p style="margin:6px 0 0">${res}</p>${tuya || acierto ? `<p class="nota-peq" style="margin:4px 0 0">${[tuya, acierto].filter(Boolean).join(' ')}</p>` : ''}</div>`;
  }).join('');
  caja.innerHTML = `<h2 style="font-size:20px;margin:18px 0 10px">Cómo acabaron las tuyas</h2>
    ${conRango >= 3 ? `<p class="nota-peq">En ${dentro} de ${conRango} la puja máxima cayó dentro del rango del precio probable.</p>` : ''}${filas}
    <p class="nota-peq">Es la puja máxima del portal, no lo que acabó aprobando el juzgado. Se apunta de las que sigues (favoritas, por fases o con una puja en la calculadora) cuando cierran.</p>`;
}
/* ---------- guion para llamar al juzgado: las preguntas y las respuestas, que van a tus notas de la ficha ---------- */
const GUION = [
  ['¿Sigue adelante la subasta?', 'Si se ha suspendido, o si el deudor ha pagado o está negociando.'],
  ['¿Está ocupado el inmueble? ¿Por quién?', 'El propio deudor, inquilinos con contrato u ocupantes sin título.'],
  ['¿Se puede visitar?', 'Cómo pedirlo: por escrito (art. 669.3 LEC), por correo o en persona.'],
  ['¿Saben de deudas de comunidad o de IBI?', 'Si la comunidad está personada en el procedimiento, lo sabrán.'],
  ['¿Hay cargas anteriores que no salgan en la certificación?', 'Otros embargos o una hipoteca anterior que siga viva.'],
  ['¿Qué procurador lleva la parte ejecutante?', 'Por si quieres negociar con el acreedor.'],
  ['Si gano, ¿cuánto suele tardar el decreto y la posesión?', 'Y cómo y dónde se ingresa el resto del precio.'],
];
function abrirGuion(l) {
  $('#guion-dlg')?.remove();
  const ce = l.cargas_doc?.contacto_edicto, ct = l.autoridad_contacto || {};
  const tel = [...(ce?.telefonos || []), String(ct['Teléfono'] || '').replace(/\D/g, '').slice(-9)].filter(t => /^\d{9}$/.test(t));
  const h = document.createElement('div');
  h.id = 'guion-dlg'; h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-label', 'Guion para llamar al juzgado');
  h.innerHTML = `<div style="max-height:92vh;overflow:auto"><h3 style="font-size:19px;margin-bottom:6px">Guion para llamar al juzgado</h3>
    <p class="nota-peq" style="margin-top:0">Llama por la mañana (suelen atender de 9 a 14 h) y ten a mano el número de subasta <b>${esc(l.id)}</b>${l.expediente ? ` y el expediente <b>${esc(l.expediente)}</b>` : ''}. Pregunta por la oficina que lleva la ejecución. Apunta aquí lo que te digan y guárdalo en tus notas de la ficha.</p>
    ${tel.length ? `<div class="fila" style="flex-wrap:wrap;margin-bottom:8px">${[...new Set(tel)].map(t => `<a class="boton sp" href="tel:${t}">Llamar ${t.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')}</a>`).join('')}</div>` : ''}
    ${GUION.map(([q, a], i) => `<label class="campo" style="margin:8px 0 0"><b>${i + 1}. ${esc(q)}</b><small class="nota-peq" style="display:block">${esc(a)}</small><textarea rows="2" data-r="${i}" style="min-height:0"></textarea></label>`).join('')}
    <div class="fila" style="flex-wrap:wrap;margin-top:10px"><button type="button" class="boton prim sp" data-h="guardar">Guardar en mis notas</button><button type="button" class="boton sp" data-h="cerrar">Cerrar</button></div></div>`;
  h.addEventListener('click', e => {
    const b = e.target.closest('[data-h]');
    if (e.target === h || b?.dataset.h === 'cerrar') { h.remove(); return; }
    if (b?.dataset.h !== 'guardar') return;
    const r = $$('textarea[data-r]', h).map(t => [GUION[+t.dataset.r][0], t.value.trim()]).filter(([, v]) => v);
    if (!r.length) { toast('No has apuntado ninguna respuesta'); return; }
    const bloque = `Llamada al juzgado (${new Date().toLocaleDateString('es-ES')}):\n` + r.map(([q, v]) => `- ${q} ${v}`).join('\n');
    S.notas[l.uid] = [(S.notas[l.uid] || '').trim(), bloque].filter(Boolean).join('\n\n');
    guardar();
    const n = $('#f-nota'); if (n) n.value = S.notas[l.uid];
    toast('Guardado en tus notas'); h.remove();
  });
  document.body.appendChild(h);
  $('textarea', h)?.focus();
}

/* ---------- lo que significa cada carga de la certificación, en palabras sencillas ----------
   b: qué es; e: qué pasa con ella en una subasta que ejecuta una deuda (en las que no ejecutan nada, o en un concurso,
   sólo se dice qué es y el pie explica lo suyo). */
const CARGA_EXPLICADA = {
  hipoteca: { b: 'Un préstamo garantizado con la casa.', e: 'Si es la que se ejecuta o es posterior, se cancela con la subasta; si es anterior, sigue y la pagas tú además de tu puja.' },
  embargo: { b: 'Un acreedor reclamó una deuda y la anotó sobre la finca.', e: 'El que se ejecuta y los posteriores se cancelan; uno anterior sigue y habría que pagarlo para quitarlo.' },
  afeccion: { b: 'Nota de que la finca responde de los impuestos de una compra o herencia (5 años) si no se pagaron. Casi nunca cuesta nada y caduca sola.' },
  servidumbre: { b: 'Un derecho de paso, de luces o de tuberías a favor de otra finca (o de esta sobre otra). Rara vez cuesta dinero: mira qué permite.', e: 'Si es anterior a la carga que se ejecuta (lo normal: suelen ser antiguas), sigue; si es posterior, se cancela.' },
  usufructo: { b: 'Otra persona tiene derecho a usar la casa o a cobrar su alquiler (a menudo de por vida).', e: 'Si es anterior a lo que se ejecuta, sigue: tendrías una casa que no puedes usar.' },
  resolutoria: { b: 'Si no se pagó el precio aplazado de una venta, el vendedor puede deshacerla.', e: 'Si es anterior y sigue viva, es un riesgo serio.' },
  arrendamiento: { b: 'Un inquilino con contrato. Si es de vivienda, la ley le deja seguir hasta cumplir 5 años de contrato (7 si el casero es una empresa) aunque la casa se subaste, esté o no inscrito (art. 13 LAU, contratos desde marzo de 2019).', e: 'Si el contrato está inscrito y es anterior a la carga que se ejecuta, sigue toda la duración pactada.' },
  vpo: { b: 'Vivienda protegida: el precio de venta y de alquiler está limitado y a veces hay que pedir permiso o la administración puede comprar antes que tú.' },
  prohibicion: { b: 'Un juez o un contrato impide vender o hipotecar la finca.', e: 'Si es anterior, puede impedir inscribir tu compra: pregunta al juzgado.' },
  demanda: { b: 'Hay un pleito sobre la finca (quién es el dueño, una herencia…).', e: 'Si es anterior y lo gana quien demandó, podrías perderla.' },
  concurso: { b: 'El dueño está en concurso de acreedores: una ejecución puede suspenderse y la subasta quedar sin efecto.' },
  tanteo: { b: 'Alguien (la administración, un copropietario, el inquilino) puede comprar por el mismo precio antes que tú.' },
  opcion: { b: 'Un tercero tiene derecho a comprar la finca a un precio pactado.', e: 'Si es anterior y sigue vigente, podría ejercerlo.' },
  anotacion: { b: 'Otra anotación provisional en el registro.', e: 'Lee a quién protege y si es anterior a la carga que se ejecuta.' },
};
function cargasExplicadasHtml(hallazgos, modo = '') {  // modo: '' (se ejecuta una deuda), 'sin' (no se ejecuta nada) o 'concurso'
  const tipos = [...new Set((hallazgos || []).map(h => h.tipo).filter(t => CARGA_EXPLICADA[t]))];
  if (!tipos.length) return '';
  const nombre = t => (hallazgos.find(h => h.tipo === t) || {}).nombre || t;
  const texto = t => { const x = CARGA_EXPLICADA[t]; return modo || !x.e ? x.b : `${x.b} ${x.e}`; };
  const pie = modo === 'sin' ? 'Aquí no se ejecuta ninguna deuda: lo inscrito sigue después de la compra, salvo que el edicto o las condiciones digan que se cancela.'
    : modo === 'concurso' ? 'En las ventas de un concurso el juez suele mandar cancelar las cargas (art. 225 del Texto Refundido de la Ley Concursal): confírmalo en el plan de liquidación o en las condiciones de la subasta.'
    : 'Lo que sigue o se cancela depende del orden en el registro: se cancelan la carga que se ejecuta y las posteriores (art. 674 LEC).';
  return `<details class="desp" style="margin-top:8px"><summary>Qué significa cada una</summary><div class="lista-def" style="margin-top:6px">${tipos.map(t => `<div><small>${esc(nombre(t))}</small><span class="nota-peq">${esc(texto(t))}</span></div>`).join('')}</div>
    <p class="nota-peq">${pie} Es una explicación general, no un análisis de esta finca.</p></details>`;
}

/* ---------- reforma: cuánto puede costar según lo que haya que hacer (cifras orientativas de 2026) ---------- */
const REFORMA = [['', 'Elige un nivel', 0], ['pintar', 'Pintar y pequeños arreglos', 100], ['basica', 'Reforma básica (suelos, pintura, sin obra grande)', 450],
  ['media', 'Reforma media (cocina, baño, suelos e instalaciones)', 700], ['alta', 'Reforma de calidad', 1000]];
function guardarTras(uid, cambio) {
  const s = S.fases[uid]; if (!s) return;
  const t = { ...trasDe(uid), ...cambio };
  const f = fotoDe(uid, s);
  // los plazos ya calculados van en la copia: el ordenador te avisa unos días antes de cada uno
  t.plazos = pasosTrasGanar(f, t).filter(p => p.fecha).map(p => ({ k: p.k, que: p.que, fecha: p.fecha, hecho: !!(t.hechos || {})[p.k] }));
  s.tras = t; guardar();
}
function icsPlazos(uid) {
  const s = S.fases[uid]; if (!s) return;
  const f = fotoDe(uid, s), t = trasDe(uid), pasos = pasosTrasGanar(f, t).filter(p => p.fecha && !(t.hechos || {})[p.k]);
  if (!pasos.length) { toast('Aún no hay fechas: apunta cuándo te notifican y la del decreto', 4000); return; }
  const ahora = new Date(), ref = `Subasta ${f.id || uid}${f.lote ? ' lote ' + f.lote : ''}${f.expediente ? ' · expediente ' + f.expediente : ''}`;
  const dSig = iso => { const d = deIso(iso); d.setDate(d.getDate() + 1); return isoDe(d).replace(/-/g, ''); };
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Subastas BOE//App//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...pasos.flatMap(p => ['BEGIN:VEVENT', `UID:tras-${p.k}-${uid.replace(/[^\w-]/g, '-')}@subastas-app`, `DTSTAMP:${icsFecha(ahora)}`,
      `DTSTART;VALUE=DATE:${p.fecha.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${dSig(p.fecha)}`, `SUMMARY:${icsTexto(`Último día: ${minus(p.que)} (${f.titulo || uid})`)}`,
      `DESCRIPTION:${icsTexto(`${p.txt.replace(/<[^>]+>/g, '')}\n${ref}${f.url ? '\n' + f.url : ''}`)}`, ...(f.url ? [`URL:${f.url}`] : []),
      ...['-P3D', 'PT9H'].flatMap(tr => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTexto(p.que)}`, `TRIGGER:${tr}`, 'END:VALARM']), 'END:VEVENT']),
    'END:VCALENDAR'];
  entregarIcs(lineas.map(icsPlegar).join('\r\n') + '\r\n', `plazos-${(f.id || uid).replace(/[^\w-]/g, '-')}.ics`, f.titulo || uid);
}
/* ---------- novedades de las guardadas: lo que ha cambiado desde la última vez que las miraste ---------- */
const CERRADAS_FASE = ['ganada', 'perdida', 'descartada'];
const seguidas = () => [...new Set([...S.favs, ...Object.entries(S.fases).filter(([, f]) => !CERRADAS_FASE.includes(f.fase)).map(([u]) => u)])];
const instantanea = l => ({ fin: l.fin || null, pujas: l.con_pujas || null, valor: l.valor || null, titulo: l.titulo || '',
  cierre48: !!l.fin && quedan(l.fin).h > 0 && quedan(l.fin).h <= 48 });
function apuntarSeguidas() {  // las nuevas se apuntan sin avisar; las que ya no sigues, se olvidan
  const vivas = new Set(seguidas());
  let cambio = false;
  for (const u of vivas) if (!S.instant[u] && porUid[u]) { S.instant[u] = instantanea(porUid[u]); cambio = true; }
  for (const u of Object.keys(S.instant)) if (!vivas.has(u)) { delete S.instant[u]; cambio = true; }
  if (cambio) guardar();
}
function novedades() {
  apuntarSeguidas();
  const out = [];
  for (const u of seguidas()) {
    const a = S.instant[u], l = porUid[u];
    if (!a) continue;
    const cambios = [];
    if (!l) {
      if (!a.ida) cambios.push(a.fin && new Date(a.fin) <= new Date() ? 'Ha cerrado.' : 'Ya no está en los datos: puede que la hayan suspendido o cancelado.');
    } else {
      if (a.pujas !== 'alguna' && l.con_pujas === 'alguna') cambios.push('Ha recibido su primera puja.');
      if (a.fin && l.fin && new Date(a.fin).getTime() !== new Date(l.fin).getTime()) cambios.push(`Cambia el cierre: ahora el ${fecha(l.fin)}.`);
      if (a.valor && l.valor && Math.abs(a.valor - l.valor) >= 1) cambios.push(`Cambia el valor de subasta: de ${eur(a.valor)} a ${eur(l.valor)}.`);
      if (!a.cierre48 && l.fin && quedan(l.fin).h > 0 && quedan(l.fin).h <= 48) cambios.push(`Cierra en ${quedan(l.fin).txt}.`);
    }
    if (cambios.length) out.push({ uid: u, titulo: l?.titulo || a.titulo || S.fases[u]?.foto?.titulo || u, cambios, existe: !!l });
  }
  return out;
}
function novedadesVistas() {
  for (const u of seguidas()) S.instant[u] = porUid[u] ? instantanea(porUid[u]) : { ...(S.instant[u] || {}), ida: true };
  guardar(); marcarPestanaGuardadas(0);
}
function marcarPestanaGuardadas(n) {
  const a = document.querySelector('nav.tabs a[data-v="guardadas"]');
  if (!a) return;
  a.classList.toggle('con-novedad', n > 0);
  a.setAttribute('aria-label', n > 0 ? `Guardadas: ${n === 1 ? 'una con novedades' : n + ' con novedades'}` : 'Guardadas');
}
function novedadesHtml(ns) {
  if (!ns.length) return '';
  return `<div class="tarjeta novedades"><h3>Novedades desde tu última visita</h3>${ns.map(n => `<div class="nov">${n.existe ? `<a href="#${slug(n.uid)}"><b>${esc(n.titulo)}</b></a>` : `<b>${esc(n.titulo)}</b>`}<ul class="nota-peq">${n.cambios.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`).join('')}
    <button class="boton" id="g-visto">Entendido</button></div>`;
}
function pintarGuardadas() {
  const v = $('#v-guardadas');
  if (!v || !S) return;
  const conFase = Object.entries(S.fases || {});
  const enFase = new Set(conFase.map(([u]) => u));
  const favs = S.favs.filter(u => !enFase.has(u)).map(u => porUid[u]).filter(Boolean);
  const conNotas = Object.keys(S.notas).filter(u => S.notas[u] && !S.favs.includes(u) && !enFase.has(u)).map(u => porUid[u]).filter(Boolean);
  const idas = S.favs.filter(u => !porUid[u] && !enFase.has(u)).length;
  const tablero = FASES.map(([k, t]) => {
    const items = conFase.filter(([, s]) => s.fase === k).sort((a, b) => (a[1].fecha || '9').localeCompare(b[1].fecha || '9'));
    return items.length ? `<div class="tarjeta fase-${k}"><h3>${t} <small class="nota-peq">(${items.length})</small></h3>${items.map(([u, s]) => filaSeguimiento(u, s)).join('')}</div>` : '';
  }).join('');
  const ns = novedades();
  marcarPestanaGuardadas(ns.length);
  const copiaAbierta = !!$('#g-copia-d')?.open;  // si estaba abierta (conectando, recuperando), que siga abierta
  v.innerHTML = `<div class="cab"><h1>Guardadas</h1><p>Tu seguimiento por fases, tus favoritas y las subastas con notas. Se guardan en este navegador.</p></div>
    ${novedadesHtml(ns)}
    <div id="g-vivo">${vivoGuardadasHtml()}</div>
    ${S.favs.filter(u => porUid[u]).length >= 2 || S.comparar.length ? `<p style="margin:0 0 12px"><a class="boton" href="#comparar">${S.comparar.length ? `Ver la comparación (${S.comparar.length})` : 'Comparar guardadas lado a lado'}</a></p>` : ''}
    ${tablero ? `<h2 style="font-size:20px;margin:6px 0 10px">Seguimiento</h2>${tablero}` : '<p class="nota-peq">Para seguir una subasta por fases (en estudio, puja preparada, ganada…), elige la fase en su ficha, debajo de tus notas.</p>'}
    <h2 style="font-size:20px;margin:18px 0 10px">Favoritas</h2>
    ${idas ? `<p class="nota-peq">${idas === 1 ? 'Una guardada ya no está' : idas + ' guardadas ya no están'} en los datos: han cerrado o se han retirado.</p>` : ''}
    ${favs.length ? favs.map(tarjeta).join('') : `<p class="vacio">${conFase.length ? 'Las que sigues por fases están arriba. ' : ''}Pulsa el corazón de una subasta para tenerla aquí.</p>`}
    ${conNotas.length ? '<h2 style="font-size:20px;margin:18px 0 10px">Con notas</h2>' + conNotas.map(tarjeta).join('') : ''}
    <div id="g-cierres"></div>
    <details class="desp" style="margin-top:18px" id="g-copia-d" ${GH?.error || copiaAbierta ? 'open' : ''}><summary>Copia de seguridad, avisos y resumen semanal${GH ? (GH.error ? ' · <span style="color:var(--mal)">con problemas</span>' : ' · conectada') : ''}</summary>
      <div id="g-copia"></div>
      <h4 style="margin:16px 0 4px">Copia a mano</h4>
      <p class="nota-peq" style="margin-top:0">Favoritas, notas, seguimiento, cálculos y búsquedas viven en este navegador. Descarga una copia y cárgala en otro (del ordenador al móvil, o al cambiar de móvil).</p>
      <div class="fila"><button class="boton sp" id="g-exportar">Descargar copia</button><label class="boton sp" style="cursor:pointer">Cargar copia<input type="file" id="g-importar" accept="application/json,.json" hidden></label></div></details>`;
  pintarCopiaGH();
  refrescarVivo();
  pintarCierres();
  $('#g-visto')?.addEventListener('click', () => { novedadesVistas(); pintarGuardadas(); });
  $('#g-exportar').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'subastas-boe', version: 1, fecha: new Date().toISOString(), datos: S }, null, 1)], { type: 'application/json' }));
    a.download = `subastas-mis-datos-${hoyLocal()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#g-importar').onchange = async e => {
    const fichero = e.target.files?.[0]; if (!fichero) return;
    try {
      const j = JSON.parse(await fichero.text());
      const d = j?.app === 'subastas-boe' ? j.datos : null;
      if (!esObj(d) || !Array.isArray(d.favs)) throw new Error('no es una copia de esta app');
      if (!confirm('¿Juntar la copia con lo que tienes aquí? Si una subasta está en los dos, se queda lo de la copia.')) return;
      juntarCopia(d);
      toast('Copia cargada');
    } catch (err) { toast('No se pudo cargar: ' + err.message, 4000); }
    e.target.value = '';
  };
}

/* Junta una copia (fichero o GitHub) con lo de este navegador: si algo está en los dos, manda la copia */
function juntarCopia(d) {
  const limpia = sanear(d), antes = JSON.stringify(S);
  try {
    S.favs = [...new Set([...S.favs, ...limpia.favs])];
    for (const k of ['notas', 'calc', 'checks', 'fases', 'visitas', 'pp', 'cierres']) S[k] = { ...S[k], ...limpia[k] };
    for (const [u, v] of Object.entries(limpia.pujaVista)) if (!S.pujaVista[u] || v.t > S.pujaVista[u].t) S.pujaVista[u] = v;  // la más nueva
    if (limpia.personasT && (!S.personasT || limpia.personasT > S.personasT)) { S.personas = limpia.personas; S.personasT = limpia.personasT; }
    S.busquedas = [...S.busquedas, ...limpia.busquedas.filter(b => !S.busquedas.some(x => x.nombre === b.nombre))];
    pintarGuardadas(); pintarAvisos();
  } catch (err2) { S = JSON.parse(antes); pintarGuardadas(); pintarAvisos(); throw err2; }
  guardar();
}

/* ---------- copia automática en un repositorio privado de tu GitHub ----------
   La app sube su estado (S) a copias/<este dispositivo>.json con un token que sólo puede escribir en ese
   repositorio. El ordenador lo baja cada mañana: copia en el PC, avisos de lo que sigues y resumen de los lunes.
   El token vive sólo en este navegador (CLAVE_GH), nunca en S ni en las copias. */
const CLAVE_GH = 'subastas-boe:github';
const REPO_GH = 'subastas-datos';
const duenoWeb = () => /^([\w-]+)\.github\.io$/i.exec(location.hostname)?.[1] || '';
function leerGH() {
  try { const g = JSON.parse(localStorage.getItem(CLAVE_GH) || 'null'); GH = esObj(g) && typeof g.token === 'string' && /^[\w-]+\/[\w.-]+$/.test(g.repo || '') && /^[\w-]+$/.test(g.id || '') ? g : null; }
  catch { GH = null; }
  return GH;
}
const guardarGH = () => { try { GH ? localStorage.setItem(CLAVE_GH, JSON.stringify(GH)) : localStorage.removeItem(CLAVE_GH); } catch { /* sin almacenamiento: se pierde al cerrar */ } };
function nombreDispositivo() {
  const u = navigator.userAgent, ipad = /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
  const base = /iPhone/.test(u) ? 'iPhone' : ipad ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Navegador';
  return base + (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches ? ' (icono)' : '');
}
const aB64 = t => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = t => new TextDecoder().decode(Uint8Array.from(atob(String(t || '').replace(/\s/g, '')), c => c.charCodeAt(0)));
const datosCopia = () => ({ ...S, vistos: undefined, vistas: undefined, vistasDesde: undefined, busquedas: S.busquedas.map(({ vistos, ...b }) => b) });
const huella = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
const ghFetch = (g, ruta, opc = {}) => fetch(`https://api.github.com/repos/${g.repo}${ruta}`, { cache: 'no-store', ...opc,
  headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + g.token, 'X-GitHub-Api-Version': '2022-11-28', ...(opc.body ? { 'Content-Type': 'application/json' } : {}) } });
const errorGH = st => st === 401 ? 'GitHub no acepta el token: ha caducado o lo has borrado. Crea otro y vuelve a conectar.'
  : st === 403 ? 'El token no puede escribir en el repositorio: al crearlo, elige ese repositorio y el permiso «Contents: Read and write».'
  : st === 404 ? `No encuentro el repositorio: comprueba el nombre y que el token tenga acceso a él. Si te ha pasado la app otra persona, el repositorio es el que te ha dicho (algo como ${duenoWeb() || 'usuario'}/subastas-tunombre), no ${REPO_GH}.`
  : st === 0 ? 'Sin conexión con GitHub: se volverá a intentar.' : `GitHub ha contestado con un error (${st}): se volverá a intentar.`;
let copiaTemp = 0, copiaEnCurso = null, copiaPendiente = false, copiaEspera = 0;
// Sin red o con GitHub fallando, se vuelve a intentar sola: al minuto, a los 2, 4… (como mucho cada 30) y al volver la red
function reintentarCopia(st) {
  if ([401, 403, 404].includes(st)) return;  // eso no se arregla solo
  copiaEspera = Math.min(30 * 60000, copiaEspera ? copiaEspera * 2 : 60000);
  programarCopia(copiaEspera);
}
function programarCopia(ms = 60000) {
  if (!GH || !S) return;
  if ([401, 403, 404].includes(GH.errorCod)) return;  // hasta que lo arregles («Subir ahora» o volver a conectar)
  copiaPendiente = true;
  clearTimeout(copiaTemp); copiaTemp = setTimeout(() => subirCopia(), ms);
}
async function subirCopia({ forzar = false, alSalir = false } = {}) {
  if (!GH || !S) return false;
  if (copiaEnCurso) { copiaPendiente = true; return copiaEnCurso; }
  clearTimeout(copiaTemp);
  const datos = datosCopia(), marca = huella(JSON.stringify(datos));
  if (!forzar && marca === GH.huella && !GH.error) { copiaPendiente = false; return true; }
  copiaPendiente = false;
  const g = GH, cuerpo = JSON.stringify({ app: 'subastas-boe', version: 1, fecha: new Date().toISOString(), dispositivo: { id: g.id, nombre: g.nombre }, datos }, null, 1);
  const ruta = `/contents/copias/${g.id}.json`;
  const json = sha => JSON.stringify({ message: `Copia de ${g.nombre}`, content: aB64(cuerpo), ...(sha ? { sha } : {}) });
  copiaEnCurso = (async () => {
    let cuerpoPut = json(g.sha);
    // al cerrar la app el navegador sólo deja terminar peticiones pequeñas (keepalive, 64 KB)
    let r = await ghFetch(g, ruta, { method: 'PUT', body: cuerpoPut, keepalive: alSalir && cuerpoPut.length < 60000 });
    if (r.status === 409 || r.status === 422) {  // el sha que teníamos ya no vale (o el fichero no existe aún)
      const a = await ghFetch(g, ruta);
      const sha = a.ok ? (await a.json()).sha : null;
      r = await ghFetch(g, ruta, { method: 'PUT', body: json(sha) });
    }
    if (GH !== g) return false;  // se desconectó mientras tanto
    if (!r.ok) { g.error = errorGH(r.status); g.errorCod = r.status; guardarGH(); pintarCopiaGH(); reintentarCopia(r.status); return false; }
    const j = await r.json().catch(() => ({}));
    g.sha = j.content?.sha || null; g.huella = marca; g.ult = new Date().toISOString(); delete g.error; delete g.errorCod; copiaEspera = 0;
    guardarGH(); pintarCopiaGH();
    return true;
  })().catch(() => { if (GH === g) { g.error = errorGH(0); g.errorCod = 0; guardarGH(); pintarCopiaGH(); reintentarCopia(0); } return false; })
    .finally(() => { copiaEnCurso = null; if (copiaPendiente && GH && !copiaEspera) programarCopia(); });  // con un reintento ya programado, no se pisa su espera
  return copiaEnCurso;
}
function iniciarCopiaGH() {
  // al salir (cambiar de app, bloquear el móvil), lo que quedaba por subir se sube ya
  const alSalir = () => { if (copiaPendiente && GH) subirCopia({ alSalir: true }); };
  addEventListener('online', () => { if (GH && (copiaPendiente || GH.errorCod === 0)) programarCopia(3000); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') alSalir(); });
  addEventListener('pagehide', alSalir);
  if (!GH) return;
  if (GH.errorCod === 401) setTimeout(() => toast('La copia en tu GitHub no funciona: el token ha caducado. Míralo en Guardadas', 6000), 2500);
  const viejo = !GH.ult || Date.now() - new Date(GH.ult) > 20 * 3600e3;
  if (viejo && ![401, 403, 404].includes(GH.errorCod)) { copiaPendiente = true; clearTimeout(copiaTemp); copiaTemp = setTimeout(() => subirCopia({ forzar: true }), 8000); }
  else if (GH.huella !== huella(JSON.stringify(datosCopia())) || GH.error && GH.errorCod !== 401 && GH.errorCod !== 403) programarCopia(8000);
}
const haceCuanto = iso => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 48 * 60 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
/* ---------- en directo: lo que ve la vigilancia del PC cada media hora ----------
   El ordenador deja vigilar.json en la rama «estado» de tu repositorio privado de la copia (nunca en la web pública):
   cómo van las pujas de tus guardadas que cierran en 48 horas, su cierre y los últimos cambios. Se lee con tu token. */
let VIVO = null, vivoLeido = 0, vivoEnCurso = null;
const vivoLimpio = d => {
  if (!esObj(d) || !esObj(d.subastas)) return null;
  const txt = x => typeof x === 'string' ? x.slice(0, 400) : '';
  const subastas = {};
  for (const [id, e] of Object.entries(d.subastas)) {
    if (!esObj(e) || !/^[\w-]+$/.test(id)) continue;
    subastas[id] = { uid: txt(e.uid) || id, nombre: txt(e.nombre) || id, fin: txt(e.fin), visto: txt(e.visto), estado: txt(e.estado),
      pujas: e.pujas == null ? null : txt(e.pujas), privada: e.privada === true, cerrada: e.cerrada === true,
      historial: (Array.isArray(e.historial) ? e.historial : []).filter(h => esObj(h) && txt(h.hora) && txt(h.texto)).slice(-5).map(h => ({ hora: txt(h.hora), texto: txt(h.texto) })) };
  }
  const sd = esObj(d.salud) ? d.salud : null, act = sd && esObj(sd.actualizacion) ? sd.actualizacion : null;
  const salud = sd ? { act: act && txt(act.fin) ? { fin: txt(act.fin), resultado: txt(act.resultado), publicada: typeof act.publicada === 'boolean' ? act.publicada : null } : null,
    vigilar: txt(sd.vigilar), pendientes: Number.isInteger(sd.pendientes) && sd.pendientes >= 0 ? sd.pendientes : 0 } : null;
  return { subastas, salud };
};
/* «Tu ordenador» en Info: cómo terminó la última actualización, la última vuelta de la vigilancia y los avisos que esperan */
function saludHtml() {
  if (!GH) return `<div class="tarjeta"><h3>Tu ordenador</h3><p class="nota-peq" style="margin:6px 0 0">Conecta la copia automática (en Guardadas) para ver aquí cómo está: la última actualización, la vigilancia y los avisos pendientes.</p></div>`;
  const sl = VIVO?.salud;
  if (!sl) return `<div class="tarjeta"><h3>Tu ordenador</h3><p class="nota-peq" style="margin:6px 0 0">Aún no hay datos: llegan con la próxima vuelta de la vigilancia (cada media hora, con el ordenador encendido).</p></div>`;
  const horas = iso => (Date.now() - new Date(iso)) / 36e5;
  const a = sl.act, mal = 'style="color:var(--mal)"';
  const RES = { ok: 'terminó bien', 'con avisos': 'terminó con avisos', error: 'se paró por un error', 'parada a mano': 'se paró a mano' };
  const actTxt = !a ? 'sin datos todavía' : `${fecha(a.fin)} (${haceCuanto(a.fin)}): ${RES[a.resultado] || esc(a.resultado || '—')}${a.publicada === false ? ', <b>sin publicar en internet</b>' : a.publicada ? ', publicada' : ''}`;
  const actMal = !!a && (horas(a.fin) > 30 || a.resultado === 'error' || a.publicada === false);
  // durante una actualización larga la vigilancia no sube nada: hasta 3 h y media sin noticias es normal
  const vigMal = sl.vigilar && horas(sl.vigilar) > 3.5;
  return `<div class="tarjeta"><h3>Tu ordenador</h3><div class="lista-def" style="margin-top:8px">
    <div><small>Última actualización</small><span ${actMal ? mal : ''}>${actTxt}</span></div>
    <div><small>Vigilancia (cada media hora)</small><span ${vigMal ? mal : ''}>${sl.vigilar ? `última vuelta ${haceCuanto(sl.vigilar)}${vigMal ? ': ¿está apagado o sin internet?' : ''}` : '—'}</span></div>
    <div><small>Avisos pendientes</small><span ${sl.pendientes ? mal : ''}>${sl.pendientes ? `${sl.pendientes} esperando a que haya internet` : 'ninguno'}</span></div></div>
    <p class="nota-peq">Lo sube la vigilancia a tu repositorio privado (la hora va redondeada a la hora en punto). Si el ordenador está apagado, esto no cambia.</p></div>`;
}
function leerVivo(forzar = false) {
  if (!GH || [401, 403, 404].includes(GH.errorCod)) return Promise.resolve(VIVO);
  if (!forzar && Date.now() - vivoLeido < 120000) return Promise.resolve(VIVO);
  if (vivoEnCurso) return vivoEnCurso;
  const g = GH;
  vivoEnCurso = (async () => {
    try {
      const r = await ghFetch(g, '/contents/vigilar.json?ref=estado');
      if (GH !== g) return VIVO;
      vivoLeido = Date.now();
      if (r.status === 404) VIVO = null;  // aún no hay nada (o el ordenador no vigila nada)
      else if (r.ok) VIVO = vivoLimpio(JSON.parse(deB64((await r.json()).content)));
    } catch { /* sin red: lo último que había */ }
    return VIVO;
  })().finally(() => { vivoEnCurso = null; });
  return vivoEnCurso;
}
const vivoDe = id => VIVO?.subastas?.[id] || null;
const vivoEstado = v => v.cerrada ? ({ suspendida: 'suspendida', cancelada: 'cancelada', concluida: 'terminada' }[v.estado] || 'cerrada')
  : v.privada ? 'pujas secretas: sólo se vigila el cierre' : (v.pujas || 'sin datos de pujas');
function vivoGuardadasHtml() {
  const vs = Object.entries(VIVO?.subastas || {}).sort((a, b) => (a[1].fin || '9').localeCompare(b[1].fin || '9'));
  if (!vs.length) return '';
  return `<div class="tarjeta"><h3>En directo <small class="nota-peq">(lo que ve tu ordenador)</small></h3>
    ${vs.map(([id, v]) => { const u = porUid[v.uid] ? v.uid : null, ult = v.historial[v.historial.length - 1];
      return `<a class="fila-seg" href="${u ? '#' + slug(u) : esc(`https://subastas.boe.es/detalleSubasta.php?idSub=${id}`)}" ${u ? '' : 'target="_blank" rel="noopener"'}><span class="sp"><b>${esc(v.nombre)}</b>
        <small><b style="color:${v.cerrada ? 'var(--duda)' : /con pujas|tiene pujas|puja más alta/.test(v.pujas || '') ? 'var(--ok)' : 'inherit'}">${esc(vivoEstado(v))}</b>${v.fin && !v.cerrada ? ` · cierra ${fecha(v.fin)}` : ''}${v.visto ? ` · mirado ${haceCuanto(v.visto)}` : ''}</small>
        ${ult ? `<small>Último cambio (${haceCuanto(ult.hora)}): ${esc(ult.texto)}</small>` : ''}</span></a>`; }).join('')}
    <p class="nota-peq">Las guardadas que cierran en menos de 48 horas: las mira cada hora y, en las 3 últimas, cada media hora. Sin entrar con tu usuario el portal no enseña el importe de las pujas. Si el ordenador está apagado, esto no se actualiza: mira la hora de «mirado».</p></div>`;
}
function vivoFichaHtml(l) {
  const v = vivoDe(l.id); if (!v) return '';
  return `<div class="tarjeta"><h3>En directo</h3>
    <p style="margin:6px 0 0"><b>${esc(vivoEstado(v))}</b>${v.fin && !v.cerrada ? ` · cierra ${fecha(v.fin)}` : ''}</p>
    <p class="nota-peq" style="margin:4px 0 0">Mirado por tu ordenador ${v.visto ? haceCuanto(v.visto) : '—'} (cada hora; en las 3 últimas, cada media hora).</p>
    ${v.historial.length ? `<ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">${v.historial.slice().reverse().map(h => `<li>${esc(haceCuanto(h.hora))}: ${esc(h.texto)}</li>`).join('')}</ul>` : ''}</div>`;
}
function refrescarVivo() {
  const antes = JSON.stringify(VIVO);
  leerVivo().then(() => {
    if (JSON.stringify(VIVO) === antes) return;
    const g = $('#g-vivo'); if (g) g.innerHTML = vivoGuardadasHtml();
    const fv = $('#f-vivo'), l = fv && porUid[fv.dataset.uid]; if (l) fv.innerHTML = vivoFichaHtml(l);
  });
}
function pintarCopiaGH() {
  const c = $('#g-copia'); if (!c) return;
  const dueno = duenoWeb();
  if (!GH) {
    const urlRepo = `https://github.com/new?name=${REPO_GH}&visibility=private&description=${encodeURIComponent('Copia privada de la app de subastas')}`;
    const urlToken = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Subastas ' + nombreDispositivo())}&description=${encodeURIComponent('Copia de la app de subastas: solo el repositorio ' + REPO_GH)}${dueno ? '&target_name=' + dueno : ''}&expires_in=365&contents=write`;
    c.innerHTML = `<h4 style="margin:12px 0 4px">Copia automática en tu GitHub</h4>
      <p class="nota-peq" style="margin-top:0"><b>¿Te ha pasado la app otra persona?</b> No tienes que crear nada: pega abajo el token que te ha dado y, en «Repositorio», el que te diga (por ejemplo <code>${esc(dueno || 'usuario')}/subastas-tunombre</code>). Después, en Avisos, crea tu canal.</p>
      <p class="nota-peq" style="margin-top:0">Que la app guarde sola, a cada cambio, tus guardadas, notas, cálculos, fases y búsquedas en un repositorio <b>privado</b> de tu GitHub. Con eso, tu ordenador cada mañana:</p>
      <ul class="nota-peq" style="padding-left:18px"><li>guarda una copia (con todo el historial) en la carpeta de la app;</li><li>te avisa por ntfy de lo que cambie en lo que sigues: primera puja, cambio de fecha, documentos nuevos, que cierra mañana y cómo acabó;</li><li>los lunes te manda un resumen de la semana;</li><li>avisa de las búsquedas que guardes aquí, sin copiarlas a config.json.</li></ul>
      <ol class="nota-peq" style="padding-left:18px">
        <li><a href="${esc(urlRepo)}" target="_blank" rel="noopener">Crea el repositorio privado «${REPO_GH}»</a> (sin README, vacío). Sólo la primera vez.</li>
        <li><a href="${esc(urlToken)}" target="_blank" rel="noopener">Crea un token</a>. En «Repository access» elige <b>Only select repositories</b> y marca <b>${REPO_GH}</b>; el permiso «Contents: Read and write» ya viene puesto. Pulsa «Generate token» y cópialo (empieza por <code>github_pat_</code>).</li>
        <li>Pégalo aquí y pulsa «Conectar».</li></ol>
      <label class="campo">Token<input type="password" id="gh-token" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>
      <label class="campo">Repositorio<input type="text" id="gh-repo" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(dueno ? dueno + '/' + REPO_GH : '')}" placeholder="tu-usuario/${REPO_GH}"></label>
      <label class="campo">Nombre de este dispositivo<input type="text" id="gh-nombre" autocomplete="off" maxlength="40" value="${esc(nombreDispositivo())}"></label>
      <button class="boton ancho" id="gh-conectar">Conectar</button>
      <p class="nota-peq" id="gh-msg" role="status"></p>
      <p class="nota-peq">El token se guarda sólo en este navegador y sólo puede escribir en ese repositorio. Las fotos de las visitas no se suben: se quedan en el móvil. Cada dispositivo que conectes (el móvil, el navegador del PC) tiene su propio token y su propia copia.</p>`;
    $('#gh-conectar').onclick = () => conectarGH($('#gh-token').value, $('#gh-repo').value, $('#gh-nombre').value);
    return;
  }
  c.innerHTML = `<h4 style="margin:12px 0 4px">Copia automática en tu GitHub</h4>
    <p class="nota-peq" style="margin-top:0">Conectada a <b>${esc(GH.repo)}</b> como «${esc(GH.nombre)}». ${GH.ult ? `Última copia: <b>${haceCuanto(GH.ult)}</b> (${esc(fecha(GH.ult))}).` : 'Aún no se ha subido ninguna copia.'} Se sube sola un minuto después de cada cambio y al salir de la app. El ordenador la baja cada mañana.</p>
    ${GH.error ? `<p class="nota-peq" style="color:var(--mal)"><b>${esc(GH.error)}</b></p>` : ''}
    <div class="fila" style="flex-wrap:wrap"><button class="boton sp" id="gh-subir">Subir ahora</button><button class="boton sp" id="gh-recuperar">Recuperar</button></div>
    <div id="gh-copias"></div>
    ${esDueno() ? personasHtml() : `<p class="nota-peq">Tus avisos en el móvil se configuran en <a href="#avisos">Avisos</a>${S.ntfy ? ' (ya tienes canal).' : ': crea allí tu canal.'}</p>`}
    <p class="nota-peq"><button class="enlace" id="gh-desconectar">Desconectar este dispositivo</button> (la copia en GitHub se queda; para quitar el acceso del todo, borra el token en GitHub).</p>`;
  $('#gh-subir').onclick = async () => { const b = $('#gh-subir'); b.disabled = true; b.textContent = 'Subiendo…'; const ok = await subirCopia({ forzar: true }); toast(ok ? 'Copia subida a tu GitHub' : 'No se pudo subir: mira el mensaje', 3000); };
  $('#gh-recuperar').onclick = recuperarGH;
  atarPersonas();
  $('#gh-desconectar').onclick = () => { if (!confirm('¿Desconectar este dispositivo? Dejará de subir copias. Lo que ya está en GitHub no se borra.')) return; GH = null; guardarGH(); clearTimeout(copiaTemp); copiaPendiente = false; pintarGuardadas(); };
}
/* ---------- avisos para otras personas: cada una con su repositorio privado (subastas-<nombre>) y su token ---------- */
const slugPersona = n => sinAcentos(n).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'persona';
function mensajePersona(p) {
  return `Te paso mi app de subastas del BOE: ${location.origin}${location.pathname}
1. Ábrela en Safari (o Chrome) y añádela a la pantalla de inicio (Compartir → Añadir a pantalla de inicio).
2. Ábrela desde el icono, ve a Guardadas → «Copia de seguridad», pega el token que te mando aparte y en «Repositorio» pon ${p.repo}
3. Instala la app ntfy y, en Avisos → «Avisos en tu móvil», crea tu canal y suscríbete a él en ntfy.
Desde el día siguiente te llegarán avisos de tus búsquedas guardadas y de lo que sigas.
Ojo: tu copia (búsquedas, guardadas, notas y cálculos) se guarda en un repositorio privado mío para que mi ordenador te mande los avisos. Nadie más la ve, pero yo podría verla: no apuntes nada que no quieras que vea.`;
}
function personasHtml() {
  const dueno = duenoDe(GH.repo);
  const pasos = p => {
    const nombreRepo = p.repo.split('/')[1];
    const urlRepo = `https://github.com/new?name=${encodeURIComponent(nombreRepo)}&visibility=private&description=${encodeURIComponent('Copia de la app de subastas de ' + p.nombre)}`;
    const urlToken = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Subastas ' + p.nombre)}&description=${encodeURIComponent('App de subastas de ' + p.nombre + ': solo el repositorio ' + nombreRepo)}&target_name=${encodeURIComponent(dueno)}&expires_in=365&contents=write`;
    return `<ol class="nota-peq" style="padding-left:18px;margin:6px 0">
      <li><a href="${esc(urlRepo)}" target="_blank" rel="noopener">Crea su repositorio privado «${esc(nombreRepo)}»</a> (marca «Add a README file»).</li>
      <li><a href="${esc(urlToken)}" target="_blank" rel="noopener">Crea su token</a>: en «Repository access», <b>Only select repositories</b> y sólo <b>${esc(nombreRepo)}</b>; permiso «Contents: Read and write». Cópialo y mándaselo en un mensaje aparte.</li>
      <li>Mándale las instrucciones (botón de abajo). Cuando lo conecte y cree su canal, tu ordenador le avisará desde la mañana siguiente.</li></ol>
      <div class="fila" style="flex-wrap:wrap"><button class="boton sp" data-copiar="${esc(mensajePersona(p))}" data-ok="Instrucciones copiadas">Copiar instrucciones</button><button class="boton sp" data-quitar-persona="${esc(p.repo)}">Quitar</button></div>`;
  };
  const abierto = !!$('#personas-d')?.open;  // al repintar (una copia subida, un cambio), como estaba
  return `<details class="desp" id="personas-d" style="margin-top:12px"${abierto ? ' open' : ''}><summary>Avisos para otras personas${S.personas.length ? ` (${S.personas.length})` : ''}</summary>
    <p class="nota-peq" style="margin-top:4px">Quien use tu web puede recibir en su móvil los mismos avisos que tú, con sus búsquedas: subastas nuevas, chollos a punto de cerrar, cambios en lo que sigue, plazos si gana y el resumen de los lunes. Lo manda tu ordenador cada mañana. Esa persona no ve nada tuyo. Su copia (búsquedas, guardadas, notas y cálculos) se guarda en un repositorio privado tuyo y la baja tu ordenador: en tu app no la ves, pero no es secreta para ti, y así se lo dicen las instrucciones.</p>
    ${S.personas.map(p => `<div class="tarjeta" style="margin:8px 0"><b>${esc(p.nombre)}</b> <small class="nota-peq">· ${esc(p.repo)}</small>${pasos(p)}</div>`).join('')}
    ${S.personas.length < 10 ? `<div class="fila" style="align-items:end;margin-top:8px"><label class="campo sp" style="margin:0">Nombre<input type="text" id="pers-nombre" maxlength="40" autocomplete="off" placeholder="Nagore"></label><button class="boton" id="pers-anadir">Añadir</button></div>
    <p class="nota-peq" id="pers-msg" role="status"></p>` : ''}</details>`;
}
function atarPersonas() {
  const d = $('#personas-d'); if (!d) return;
  $('#pers-anadir')?.addEventListener('click', () => {
    const nombre = $('#pers-nombre').value.trim().slice(0, 40);
    const repo = `${duenoDe(GH.repo)}/subastas-${slugPersona(nombre)}`;
    if (!nombre) { $('#pers-msg').textContent = 'Escribe su nombre.'; return; }
    if (S.personas.some(p => p.repo.toLowerCase() === repo.toLowerCase())) { $('#pers-msg').textContent = 'Ya está en la lista.'; return; }
    if (repo.toLowerCase() === GH.repo.toLowerCase() || repo.toLowerCase().endsWith('/' + REPO_GH)) { $('#pers-msg').textContent = 'Ese nombre daría tu propio repositorio: añade algo más (por ejemplo el apellido).'; return; }
    S.personas.push({ nombre, repo }); S.personasT = new Date().toISOString(); guardar(); pintarCopiaGH(); $('#personas-d')?.setAttribute('open', '');
  });
  d.addEventListener('click', e => {
    const q = e.target.closest('[data-quitar-persona]'); if (!q) return;
    if (!confirm('¿Quitar a esta persona? Dejará de recibir avisos. Su repositorio y su token siguen en GitHub: bórralos allí si quieres.')) return;
    S.personas = S.personas.filter(p => p.repo !== q.dataset.quitarPersona); S.personasT = new Date().toISOString(); guardar(); pintarCopiaGH(); $('#personas-d')?.setAttribute('open', '');
  });
}
async function conectarGH(token, repo, nombre) {
  const msg = t => { const m = $('#gh-msg'); if (m) m.textContent = t; };
  token = String(token || '').trim();
  repo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  nombre = String(nombre || '').trim().slice(0, 40) || nombreDispositivo();
  if (!/^(github_pat_|ghp_)\w{20,}$/.test(token)) return msg('Eso no parece un token de GitHub: empieza por github_pat_ (cópialo entero).');
  if (!/^[\w-]+\/[\w.-]+$/.test(repo)) return msg('El repositorio se escribe usuario/nombre, por ejemplo ' + (duenoWeb() || 'tu-usuario') + '/' + REPO_GH + '.');
  const b = $('#gh-conectar'); b.disabled = true; b.textContent = 'Comprobando…'; msg('');
  let id = null;
  try { id = localStorage.getItem(CLAVE_GH + ':dispositivo'); } catch { /* sin almacenamiento */ }
  if (!/^d[0-9a-f]{12}$/.test(id || '')) {
    id = 'd' + [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(CLAVE_GH + ':dispositivo', id); } catch { /* sin almacenamiento */ }
  }
  const g = { token, repo, id, nombre };
  try {
    const r = await ghFetch(g, '');
    if (!r.ok) throw new Error(errorGH(r.status));
    const info = await r.json();
    if (info.private !== true) throw new Error('Ese repositorio es público: tus notas quedarían a la vista de cualquiera. Hazlo privado en GitHub (Settings → Danger Zone → Change visibility) o crea otro privado.');
    GH = g; guardarGH();
    const ok = await subirCopia({ forzar: true });
    if (!ok) { const e = GH?.error || 'No se pudo subir la primera copia.'; GH = null; guardarGH(); clearTimeout(copiaTemp); copiaPendiente = false; pintarCopiaGH(); throw new Error(e); }
    toast('Conectada: la copia ya está en tu GitHub', 3500);
    pintarGuardadas();
  } catch (e) {
    msg(e.message || 'Sin conexión con GitHub.');
    const b2 = $('#gh-conectar'); if (b2) { b2.disabled = false; b2.textContent = 'Conectar'; }
    if ($('#gh-token')) { $('#gh-token').value = token; $('#gh-repo').value = repo; $('#gh-nombre').value = nombre; }
  }
}
async function recuperarGH() {
  const caja = $('#gh-copias'); if (!caja || !GH) return;
  caja.innerHTML = '<p class="nota-peq">Buscando copias…</p>';
  try {
    const r = await ghFetch(GH, '/contents/copias');
    if (r.status === 404) { caja.innerHTML = '<p class="nota-peq">Todavía no hay copias en el repositorio.</p>'; return; }
    if (!r.ok) throw new Error(errorGH(r.status));
    const lista = (await r.json()).filter(f => f.type === 'file' && /\.json$/.test(f.name)).slice(0, 8);
    const copias = (await Promise.all(lista.map(async f => {
      try {
        const x = await ghFetch(GH, '/contents/' + f.path.split('/').map(encodeURIComponent).join('/'));
        const j = JSON.parse(deB64((await x.json()).content));
        return j?.app === 'subastas-boe' && esObj(j.datos) ? { f: f.name, j } : null;
      } catch { return null; }
    }))).filter(Boolean).sort((a, b) => String(b.j.fecha).localeCompare(String(a.j.fecha)));
    if (!copias.length) { caja.innerHTML = '<p class="nota-peq">No hay copias que se puedan leer.</p>'; return; }
    caja.innerHTML = `<div class="lista-def" style="margin:8px 0">${copias.map((c, i) => `<div><small>${esc(c.j.dispositivo?.nombre || c.f)}${c.f === GH.id + '.json' ? ' (este)' : ''} · ${c.j.fecha ? esc(fecha(c.j.fecha)) : '—'}</small>
      <span>${(c.j.datos.favs || []).length} guardadas, ${Object.keys(c.j.datos.notas || {}).length} notas, ${Object.keys(c.j.datos.fases || {}).length} en seguimiento · <button class="enlace" data-gh-juntar="${i}">Juntar con lo de aquí</button></span></div>`).join('')}</div>
      <p class="nota-peq">«Juntar» añade lo de esa copia a lo que tienes aquí; si una subasta está en los dos, se queda lo de la copia. No se borra nada de aquí.</p>`;
    $$('[data-gh-juntar]', caja).forEach(b => b.addEventListener('click', () => {
      const c = copias[+b.dataset.ghJuntar];
      if (!confirm(`¿Juntar la copia de «${c.j.dispositivo?.nombre || c.f}» con lo que tienes aquí?`)) return;
      try { juntarCopia(c.j.datos); toast('Copia juntada'); } catch (e) { toast('No se pudo: ' + e.message, 4000); }
    }));
  } catch (e) { caja.innerHTML = `<p class="nota-peq" style="color:var(--mal)">${esc(e.message || 'Sin conexión con GitHub.')}</p>`; }
}

/* ---------- info ---------- */
function pintarInfo() {
  const filasItp = Object.entries(D.itp).map(([c, v]) => `<tr><td>${esc(c)}</td><td>${v.tramos.map(([h, t]) => h ? `${pctN(t)} % hasta ${kEur(h)}` : `${pctN(t)} %`).join(' · ')}${v.otros ? ` (otros inmuebles ${v.otros} %)` : ''}</td></tr>`).join('');
  const provincias = [...new Set(LOTES.map(l => l.provincia).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const listaProv = provincias.length > 1 ? provincias.slice(0, -1).join(', ') + ' y ' + provincias[provincias.length - 1] : (provincias[0] || '—');
  $('#v-info').innerHTML = `<div class="cab"><h1>Cómo funciona</h1><p>Fichas ${fechaDatos()} · ${LOTES.length} lotes</p></div>
  <div id="i-pc">${saludHtml()}</div>
  <details class="desp" open><summary>De dónde salen los datos</summary><p class="nota-peq">${esc(D.aviso)}</p>
    <p class="nota-peq">El análisis de riesgos son reglas fijas que leen los campos del anuncio y siempre citan de dónde sale cada punto. No es asesoramiento jurídico: antes de pujar, lee el edicto y la certificación de cargas, o pide a un abogado que lo revise.</p></details>
  <details class="desp"><summary>Cuándo se aprueba una puja judicial</summary>
    <ol class="nota-peq" style="padding-left:18px">
      <li>Desde el 70 % del valor de subasta: se aprueba al día siguiente del cierre y hay 20 días para pagar el resto.</li>
      <li>Por debajo del 70 %: el deudor tiene 10 días para traer a alguien que pague al menos el 60 % o toda la deuda. El acreedor ya no puede quedársela después de la subasta si hubo pujas.</li>
      <li>Si nadie mejora: se aprueba desde el 50 %, o desde el 40 % si la puja cubre toda la deuda. Por debajo, decide el letrado.</li>
      <li>Vivienda habitual del deudor: por debajo del 70 % sólo si cubre toda la deuda, y nunca por debajo del 60 %.</li>
    </ol><p class="nota-peq">Art. 670 LEC en la redacción de la Ley Orgánica 1/2025, vigente desde el 3 de abril de 2025.</p></details>
  <details class="desp"><summary>ITP por comunidad (2026)</summary><p class="nota-peq">${esc(D.fuente_itp)}</p>
    <div class="scroll"><table class="nota-peq" style="width:100%;border-collapse:collapse">${filasItp}</table></div></details>
  <details class="desp"><summary>Cómo se actualiza</summary><p class="nota-peq">Esta versión es una foto de subastas de ${esc(listaProv)}, con las fichas ${fechaDatos()}. Las subastas que ya han cerrado se ocultan (puedes verlas con «Incluir cerradas» en la Lista).</p>
    <p class="nota-peq">El motor de datos, lanzado cada día en un ordenador o una Raspberry, descubre las subastas nuevas en los anuncios del BOE y te avisa. El portal de subastas pide en su robots.txt que no lo recorran programas; por eso leer las fichas automáticamente (cifras, cargas, ocupantes) es una opción que decides tú en config.json.</p></details>`;
  leerVivo().then(() => { const c = $('#i-pc'); if (c) c.innerHTML = saludHtml(); });  // lo último que subió tu ordenador
}

/* ---------- mercado: cómo acabaron las subastas ya cerradas ---------- */
let MERCADO = null;
function cargarMercado() {
  // 404 = aún no hay datos (se guarda); fallo de red = se reintenta la próxima vez
  return MERCADO ||= fetch('datos/mercado.json', { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : r.status === 404 ? { filas: [] } : Promise.reject(new Error('HTTP ' + r.status)))
    .then(m => (m.filas ||= [], m))
    .catch(e => { MERCADO = null; return { filas: [], error: /^HTTP/.test(e.message || '') ? e.message : 'sin conexión' }; });
}
const mediana = xs => { const a = xs.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
/* Estadística de un grupo de lotes cerrados. «Puja máxima», no adjudicación: el juzgado puede no aprobarla. */
function resumenMercado(fs) {
  const conc = fs.filter(f => f.estado === 'concluida');
  const conPuja = conc.filter(f => f.puja), conDato = conc.filter(f => f.sin_pujas || f.puja);
  return {
    n: fs.length, conc: conc.length, susp: fs.filter(f => f.estado === 'suspendida' || f.estado === 'cancelada').length,
    sinDato: conc.length - conDato.length,  // p. ej. pujas secretas que el portal no publica
    sinPujas: conDato.length ? conDato.filter(f => f.sin_pujas).length / conDato.length * 100 : null,
    pct: mediana(conPuja.filter(f => f.valor).map(f => f.puja / f.valor * 100)),
    m2: conPuja.filter(f => f.m2 >= 15).length >= 3 ? mediana(conPuja.filter(f => f.m2 >= 15).map(f => f.puja / f.m2)) : null,
    nPct: conPuja.filter(f => f.valor).length,
    conDato: conDato.length,
  };
}
/* ¿Casi todo de una provincia? (el histórico sólo se lee de las de tus búsquedas) */
function cobertura(fs) {
  const n = {};
  fs.forEach(f => { if (f.prov) n[f.prov] = (n[f.prov] || 0) + 1; });
  const [prov, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || [];
  return prov && Object.keys(n).length > 1 && k / fs.length >= 0.6 ? { prov, n: k } : null;
}
const fmtPct = x => x == null ? '—' : num(Math.round(x), 0) + '\u00a0%';
const PERIODOS = [[3, 'Últimos 3 meses'], [6, 'Últimos 6 meses'], [12, 'Último año'], [0, 'Todo']];
let FM = null;  // filtros de la pestaña Mercado (se leen de S al abrirla por primera vez)
async function pintarMercado() {
  const v = $('#v-mercado');
  FM ||= Object.assign({ meses: 12, prov: '', tipos: [] }, S?.mercado || {});
  if (!MERCADO) v.innerHTML = '<div class="cab"><h1>Mercado</h1><p>Cargando…</p></div>';
  const m = await cargarMercado();
  if (m.error) {
    v.innerHTML = `<div class="cab"><h1>Mercado</h1></div><div class="tarjeta"><p class="nota-peq">No se han podido cargar los datos del mercado (${esc(m.error)}).</p><button class="boton" id="m-reintentar">Volver a intentarlo</button></div>`;
    $('#m-reintentar').onclick = () => pintarMercado();
    return;
  }
  const todas = m.filas;
  const desde = FM.meses ? new Date(Date.now() - FM.meses * 30.5 * 864e5).toISOString() : '';
  const filtrar = () => todas.filter(f => (!desde || (f.fin || '') >= desde) && (!FM.prov || f.cp === FM.prov) && (!FM.tipos.length || FM.tipos.includes(f.tipo)));
  const provs = [...new Map(todas.filter(f => f.cp).map(f => [f.cp, f.prov])).entries()].sort((a, b) => (a[1] || '').localeCompare(b[1] || ''));
  const tipos = [...new Set(todas.map(f => f.tipo).filter(Boolean))].sort();
  // un filtro guardado que ya no está en los datos no puede seguir filtrando a escondidas
  if (FM.prov && !provs.some(([c]) => c === FM.prov)) FM.prov = '';
  if (FM.tipos.some(t => !tipos.includes(t))) FM.tipos = FM.tipos.filter(t => tipos.includes(t));
  const fs = filtrar(), r = resumenMercado(fs);
  const porClave = (clave, nombre) => {
    const g = {};
    fs.forEach(f => (g[f[clave] || '—'] ||= []).push(f));
    return Object.entries(g).map(([k, xs]) => ({ k: nombre ? nombre(xs[0]) : k, ...resumenMercado(xs) }))
      .filter(x => x.conc >= 3).sort((a, b) => b.conc - a.conc);
  };
  const tabla = (filas, titulo) => filas.length ? `<div class="scroll"><table class="tabla-m"><thead><tr><th>${titulo}</th><th>Cerradas</th><th>Sin pujas</th><th>Puja/valor</th><th>€/m²</th></tr></thead><tbody>${filas.map(x =>
    `<tr><td>${esc(x.k)}</td><td>${x.conc}</td><td>${fmtPct(x.sinPujas)}</td><td>${x.nPct >= 3 ? fmtPct(x.pct) : '—'}</td><td>${x.m2 ? num(Math.round(x.m2 / 10) * 10, 0) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nota-peq">Aún no hay grupos con al menos 3 subastas cerradas.</p>';
  // Barras por mes: cuántas cerraron y cuántas sin pujas (una sola serie: el total; la parte sin pujas en rayado)
  const meses = {};
  fs.filter(f => f.estado === 'concluida').forEach(f => { const k = (f.fin || '').slice(0, 7); if (k) (meses[k] ||= { n: 0, sp: 0 }), meses[k].n++, f.sin_pujas && meses[k].sp++; });
  const ks = [], conDatos = Object.keys(meses).sort();
  if (conDatos.length) {  // de un mes al siguiente, sin saltarse los que no tuvieron cierres (12 como mucho)
    let [a, m] = conDatos[conDatos.length - 1].split('-').map(Number);
    const primero = conDatos[0];
    for (let i = 0; i < 12; i++) { const k = `${a}-${String(m).padStart(2, '0')}`; if (k < primero) break; ks.unshift(k); meses[k] ||= { n: 0, sp: 0 }; if (--m === 0) { m = 12; a--; } }
  }
  const max = Math.max(1, ...ks.map(k => meses[k].n));
  const nombreMes = (k, i) => new Date(k + '-15').toLocaleDateString('es-ES', { month: 'short' }).replace('.', '') + (i === 0 || i > 0 && k.endsWith('-01') ? ` ${k.slice(2, 4)}` : '');
  const barras = ks.length ? `<div class="barras" role="img" aria-label="Subastas cerradas por mes">${ks.map((k, i) => `<div class="barra" title="${nombreMes(k, -1)} ${k.slice(0, 4)}: ${meses[k].n} cerradas, ${meses[k].sp} sin pujas"><div class="col" style="height:${meses[k].n ? Math.max(4, meses[k].n / max * 100) : 0}%"><div class="sp" style="height:${meses[k].n ? meses[k].sp / meses[k].n * 100 : 0}%"></div></div><small>${nombreMes(k, i)}</small></div>`).join('')}</div>
    <p class="nota-peq">Altura: subastas cerradas cada mes. Parte rayada: las que acabaron sin pujas.</p>` : '';
  const ahoraIso = new Date().toISOString();
  const ultimas = fs.filter(f => f.fin && new Date(f.fin).toISOString() <= ahoraIso).sort((a, b) => new Date(b.fin) - new Date(a.fin)).slice(0, 40).map(f => `<a class="fila-m" href="${esc(f.url)}" target="_blank" rel="noopener"><span><b>${esc(f.tipo || 'Inmueble')}</b> · ${esc(f.loc || f.prov || '')}<br><small>${fecha(f.fin)} · valor ${eur(f.valor)}</small></span>
    <span class="res ${f.estado !== 'concluida' ? 'otro' : f.sin_pujas ? 'sp' : ''}">${f.estado !== 'concluida' ? esc(f.estado) : f.sin_pujas ? 'Sin pujas' : f.puja ? `${eur(f.puja)}${f.valor ? `<br><small>${fmtPct(f.puja / f.valor * 100)} del valor</small>` : ''}` : '—'}</span></a>`).join('');
  const cob = cobertura(todas);
  v.innerHTML = `<div class="cab"><h1>Mercado</h1><p>Cómo acabaron las subastas ya cerradas · ${todas.length} lotes anotados</p></div>
  ${cob ? `<p class="nota-peq">${cob.n} de ${todas.length} son de ${esc(cob.prov)}: de las provincias de tus búsquedas se recupera el último año entero; del resto de España, los últimos 6 meses, unas pocas provincias cada día.</p>` : ''}
  ${todas.length ? `<p class="nota-peq">Provincias con datos: <b>${provs.length}</b> de 52.</p>` : ''}
  ${!todas.length ? `<div class="tarjeta"><p class="nota-peq">Aún no hay subastas cerradas anotadas. Cada mañana, al actualizar, se apunta cómo acabó cada subasta que cierra (puja máxima, sin pujas, suspendida) y se recupera poco a poco el último año de tus provincias y los últimos meses del resto de España. En unos días habrá datos.</p></div>` : `
  <div class="filtros-m">
    <select id="m-meses" aria-label="Periodo">${PERIODOS.map(([k, t]) => `<option value="${k}" ${+k === FM.meses ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <select id="m-prov" aria-label="Provincia"><option value="">Todas las provincias</option>${provs.map(([c, n]) => `<option value="${c}" ${c === FM.prov ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
  </div>
  <div class="chips">${tipos.map(t => `<button class="chip ${FM.tipos.includes(t) ? 'on' : ''}" aria-pressed="${FM.tipos.includes(t)}" data-mt="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <div class="cifras-m">
    <div class="tarjeta"><b>${r.conc}</b><small>cerradas${r.susp ? ` · ${r.susp} suspendidas o canceladas` : ''}</small></div>
    <div class="tarjeta"><b>${fmtPct(r.sinPujas)}</b><small>sin ninguna puja${r.sinDato ? ` · ${r.sinDato} sin dato` : ''}</small></div>
    <div class="tarjeta"><b>${r.nPct >= 3 ? fmtPct(r.pct) : '—'}</b><small>puja máxima / valor (mediana)</small></div>
    <div class="tarjeta"><b>${r.m2 ? num(Math.round(r.m2 / 10) * 10, 0) + ' €' : '—'}</b><small>por m² (puja máxima, mediana)</small></div>
  </div>
  <div class="tarjeta"><h3>Por mes</h3>${barras || '<p class="nota-peq">Sin datos en este periodo.</p>'}</div>
  <div class="tarjeta"><h3>Por provincia</h3>${tabla(porClave('cp', f => f.prov || f.cp), 'Provincia')}</div>
  <div class="tarjeta"><h3>Por tipo</h3>${tabla(porClave('tipo'), 'Tipo')}</div>
  <div class="tarjeta"><h3>Las últimas</h3><div class="lista-m">${ultimas || '<p class="nota-peq">Ninguna con estos filtros.</p>'}</div></div>
  <p class="nota-peq">«Puja máxima» es la puja más alta en el portal, no el precio final: el juzgado o la administración puede no aprobarla (por ejemplo, si no llega al 50-70 % del valor) o el acreedor puede mejorarla. La mediana sólo se enseña con al menos 3 subastas. Datos del Portal de Subastas de la Agencia Estatal BOE.</p>`}`;
  const cambiar = cambio => { Object.assign(FM, cambio); S.mercado = { ...FM }; guardar(); pintarMercado(); };
  $('#m-meses')?.addEventListener('change', e => cambiar({ meses: +e.target.value }));
  $('#m-prov')?.addEventListener('change', e => cambiar({ prov: e.target.value }));
  $$('[data-mt]', v).forEach(b => b.addEventListener('click', () => { const t = b.dataset.mt; cambiar({ tipos: FM.tipos.includes(t) ? FM.tipos.filter(x => x !== t) : [...FM.tipos, t] }); }));
}
/* Cuantil de una lista ya ordenada (interpolando) */
const cuantil = (a, q) => { if (!a.length) return null; const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
/* En la ficha: cómo acabaron las parecidas y el precio probable. Se busca el grupo más parecido que tenga bastantes:
   misma provincia, tipo y clase de subasta (judicial, Hacienda…); si no, sin la clase; si no, toda España. */
const ORIGEN_CLASE = { 'SUB-JA': 'judiciales', 'SUB-AT': 'de Hacienda', 'SUB-RC': 'de recaudación', 'SUB-JV': 'judiciales voluntarias', 'SUB-JC': 'concursales' };
function precioProbable(l, filas) {
  const desde = new Date(Date.now() - 365 * 864e5).toISOString();
  const origen = id => String(id || '').slice(0, 6);
  const base = filas.filter(f => f.tipo === l.tipo && (f.fin || '') >= desde);
  const prov = esc(l.provincia || 'esta provincia'), clase = ORIGEN_CLASE[origen(l.id)];
  const niveles = [
    [f => f.cp === l.cod_prov && origen(f.id) === origen(l.id), `en ${prov}${clase ? ', subastas ' + clase : ''}`],
    [f => f.cp === l.cod_prov, `en ${prov}`],
    [f => origen(f.id) === origen(l.id), `en toda España${clase ? ', subastas ' + clase : ''}`],
    [() => true, 'en toda España'],
  ];
  let fs = [], donde = '';
  for (const [ok, txt] of niveles) {
    const xs = base.filter(ok), r = resumenMercado(xs);
    if (r.conDato >= 8 && r.nPct >= 5) { fs = xs; donde = txt; break; }
    if (!fs.length && r.conDato >= 5) { fs = xs; donde = txt; }  // por si ningún grupo llega: el primero con algo
  }
  const r = resumenMercado(fs);
  const nSin = fs.filter(f => f.estado === 'concluida' && f.sin_pujas).length;
  const sinTxt = !r.conDato ? '—' : nSin === 0 ? `ninguna de ${r.conDato}` : `${fmtPct(r.sinPujas)} (${nSin} de ${r.conDato})`;
  const mezcla = new Set(fs.map(f => origen(f.id))).size > 1 && !fs.every(f => origen(f.id) === origen(l.id)) && donde === 'en toda España';
  if (mezcla) donde += ', mezclando subastas judiciales y administrativas (no hay bastantes de su clase)';
  const ratios = fs.filter(f => f.estado === 'concluida' && f.puja && f.valor).map(f => f.puja / f.valor).sort((a, b) => a - b);
  const out = { r, nSin, sinTxt, donde, nRatios: ratios.length, pocas: r.conDato < 5, ratios };
  if (!out.pocas && ratios.length >= 5 && l.valor) {
    const paso = l.valor >= 50000 ? 1000 : 100, redondo = x => Math.round(x * l.valor / paso) * paso;
    [out.p25, out.p50, out.p75] = [.25, .5, .75].map(q => cuantil(ratios, q));
    [out.e25, out.e50, out.e75] = [out.p25, out.p50, out.p75].map(redondo);
  }
  return out;
}
const PARECIDAS = {};  // uid → precioProbable (para las «opciones» del simulador de puja)
let alParecidas = null;  // la ficha abierta repinta su simulador cuando llegan
/* En cuántas de las parecidas cerradas una puja de este % habría sido la más alta (las que quedaron sin pujas cuentan
   como ganadas): una pista de la competencia, no una probabilidad */
function opcionesPuja(pp, pct) {
  if (!pp || pp.pocas || !pp.ratios) return null;
  const total = pp.ratios.length + pp.nSin;
  if (total < 8) return null;
  return { gana: pp.nSin + pp.ratios.filter(x => x < pct / 100 - EPS).length, total };
}
async function pintarParecidas(l) {
  const caja = $('#f-parecidas');
  if (!caja) return;
  const m = await cargarMercado();
  if ($('#f-parecidas') !== caja) return;
  if (m.error) { caja.innerHTML = `<p class="nota-peq">No se han podido cargar los datos del mercado.</p>`; return; }
  const pp = precioProbable(l, m.filas), { r, sinTxt, donde } = pp;
  PARECIDAS[l.uid] = pp;
  if (alParecidas) alParecidas(l.uid);
  if (pp.pocas) { caja.innerHTML = '<p class="nota-peq">Todavía no hay bastantes subastas parecidas cerradas para comparar (se van anotando cada día, de toda España).</p>'; return; }
  const tipo = (l.tipo || 'inmueble').toLowerCase();
  let precioTxt = '';
  if (pp.e50 != null) {
    const mia = S.calc[l.uid]?.puja;
    const comparar = mia ? (mia < pp.e25 ? ` Tu puja de ${eur(mia)} está por debajo de lo que pagó la mayoría: puede que te ganen.` : mia > pp.e75 ? ` Tu puja de ${eur(mia)} está por encima de lo que pagaron tres de cada cuatro.` : ` Tu puja de ${eur(mia)} está dentro de lo habitual.`) : '';
    precioTxt = `<div class="precio-prob"><h4 style="margin:4px 0">Precio probable</h4><p style="margin:0">Si hay pujas, lo más habitual es que acabe en unos <b>${eur(pp.e50)}</b> (el ${fmtPct(pp.p50 * 100)} del valor); la mitad de las parecidas acabó entre <b>${eur(pp.e25)}</b> y <b>${eur(pp.e75)}</b>.${comparar}</p>
      <p class="nota-peq">Quedaron sin pujas: <b>${sinTxt}</b>. Calculado con ${pp.nRatios} subastas con pujas ${donde}, del último año. Es la puja máxima del portal, no el precio final aprobado; el estado, la ocupación y las cargas de esta en concreto pueden moverlo mucho.</p></div>`;
  }
  caja.innerHTML = `${precioTxt}<p class="nota-peq">${tipo === 'otros' ? 'Inmuebles' : esc(l.tipo)} ${donde}, último año: <b>${r.conc}</b> subastas cerradas${r.conc > r.conDato ? ` (${r.conDato} con resultado conocido)` : ''}.
    Sin ninguna puja: <b>${sinTxt}</b>${r.nPct >= 3 ? `; en las que tuvieron pujas, la máxima fue de mediana el <b>${fmtPct(r.pct)}</b> del valor de subasta` : ''}${r.m2 ? ` (unos ${num(Math.round(r.m2 / 10) * 10, 0)} €/m²)` : ''}.</p>
    <p class="nota-peq">Puja máxima en el portal, no precio final aprobado. <a href="#mercado">Ver el mercado</a></p>`;
}

/* ---------- cálculo de la puja (misma lógica que motor/calculadora.py) ---------- */
const EPS = 1e-9; // 70.000 € sobre 100.000 € cuenta como 70 % aunque la división dé 69,999999…
/* Si una subasta judicial sigue las reglas de la LO 1/2025 (nuevo = true), las anteriores (false) o no se sabe (null).
   Lo dicen el depósito y si las pujas son secretas (lo más fiable) y el año del expediente. Igual en calculadora.py. */
function senalesRegimen(l) {
  const senales = [];
  let porAnuncio = null, porAnio = null;
  const dep = l.deposito_pct;
  let porDeposito = null, porPujas = null;
  if (dep >= 15) { porDeposito = true; senales.push(`depósito del ${num(dep, 0)} %`); } else if (dep > 0 && dep <= 6) { porDeposito = false; senales.push(`depósito del ${num(dep, 0)} %`); }
  if (l.pujas_publicas === false) { porPujas = true; senales.push('pujas secretas'); } else if (l.pujas_publicas === true) { porPujas = false; senales.push('pujas visibles'); }
  const anuncioChoca = porDeposito != null && porPujas != null && porDeposito !== porPujas;
  porAnuncio = anuncioChoca ? null : porDeposito ?? porPujas;
  const m = /\/\s*(\d{4}|\d{2})\b/.exec(l.expediente || '');
  if (m) {
    const yy = new Date().getFullYear() % 100, a = m[1].length === 2 ? (+m[1] <= yy ? 2000 : 1900) + +m[1] : +m[1];
    senales.push(`expediente de ${a}`);
    porAnio = a <= 2024 ? false : a >= 2026 ? true : null;
  }
  const choque = anuncioChoca || (porAnuncio != null && porAnio != null && porAnuncio !== porAnio);
  return { senales, porAnuncio, porAnio, dep, anuncioChoca, nuevo: choque ? null : porAnuncio ?? porAnio };
}
const pctN = t => num(t, Number.isInteger(t) ? 0 : Number.isInteger(Math.round(t * 1e6) / 1e5) ? 1 : 2);
const pctTxt = p => { const f = Math.floor(p * 100 + 1e-6) / 100; return Number.isInteger(f) ? num(f, 0) : num(f, 2); };
// La ficha del lote en el portal con sesión iniciada (donde salen los documentos sólo para usuarios)
// (docs_con_usuario: 1 si el aviso está en la pestaña general, 3 si en la de bienes; el número de lote, el del portal)
const urlConUsuario = l => {
  const idLote = /[?&]idLote=([^&#]+)/.exec(l.url || l.url_bienes || '')?.[1];
  const ver = l.docs_con_usuario === 1 ? 1 : 3;
  return `https://subastas.boe.es/reg/detalleSubasta.php?idSub=${encodeURIComponent(l.id)}&ver=${ver}${ver === 3 && idLote ? '&idLote=' + idLote : ''}`;
};
// Hasta dónde puede pujar el acreedor sin poner dinero: puja sin depósito y, si gana, sólo paga lo que pase de su crédito
function techoAcreedor(l) {
  if (l.clase !== 'judicial_apremio') return '';
  const deuda = l.deuda_lote ?? (l.n_lotes === 1 ? l.deuda : null), rec = deuda && l.reclamado > deuda ? l.reclamado : null;
  if (!deuda && !(l.n_lotes > 1 && l.deuda)) return '';
  const varios = !deuda;  // varios lotes y la deuda es de todo el procedimiento
  const cifra = varios ? l.deuda : rec || deuda;
  const pct = l.valor && !varios ? ` (${pctTxt(cifra / l.valor * 100)} % del valor de subasta)` : '';
  const desglose = rec ? `${eur(deuda)} de principal y ${eur(rec - deuda)} previstos para intereses y costas` : 'según la cantidad reclamada del portal; si el edicto suma aparte intereses y costas, el margen es algo mayor';
  return `<div class="tarjeta"><h3>Hasta dónde puede pujar el acreedor</h3><p class="nota-peq" style="margin:6px 0 0">El ejecutante puede pujar sin depósito si hay otros postores y, si gana, sólo paga lo que pase de lo que se le debe. Puede pujar hasta unos <b>${eur(cifra)}</b>${pct} sin poner dinero (${desglose})${varios ? '; esa deuda es de todo el procedimiento, no sólo de este lote' : ''}.</p><p class="nota-peq" style="margin:6px 0 0">Si tu máximo queda por debajo de esa cifra, el acreedor puede superarte sin gastar nada; si queda por encima, cobra de tu puja y lo normal es que no suba más. Con una hipoteca, ese margen llega como mucho a lo que cubre la hipoteca en el Registro.</p></div>`;
}
function evaluarPuja(l, puja) {
  const v = l.valor, pct = v ? puja / v * 100 : null, vh = l.vh;
  const deuda = l.deuda_lote ?? (l.n_lotes === 1 ? l.deuda : null);
  // lo reclamado con la previsión de intereses y costas del edicto, si se ha leído
  const rec = deuda && l.reclamado > deuda ? l.reclamado : null, ic = rec ? rec - deuda : null;
  const r = (nivel, titulo, texto, art) => ({ nivel, titulo, texto, art, pct });
  if (l.puja_minima && puja < l.puja_minima) return r('mal', 'No llega a la puja mínima', `La puja mínima de esta subasta es ${eur(l.puja_minima, 2)}.`, 'Condiciones de la subasta');
  if (['tributaria', 'aeat', 'seguridad_social', 'administrativa'].includes(l.clase)) return r('duda', 'Subasta administrativa: rigen sus condiciones', 'Normalmente se adjudica a la mejor puja que alcance la puja mínima. Lee las condiciones particulares del anuncio (plazos de pago y si se admiten ofertas por debajo).', 'Condiciones del anuncio');
  if (l.clase === 'notarial') return r('duda', 'Subasta notarial: rigen sus condiciones', 'Se rige por la Ley del Notariado y por las condiciones que publica la notaría.', 'Condiciones del anuncio');
  if (l.clase === 'judicial_voluntaria') return r('duda', 'Subasta voluntaria: lo fija el juzgado', 'No es una ejecución por deudas; los mínimos y plazos los marca el edicto.', 'Edicto de la subasta');
  if (l.clase === 'concursal') return r('duda', 'Subasta concursal: rigen sus condiciones', 'Se aplica el plan de liquidación del concurso y lo que decida el juez, no los porcentajes del art. 670 LEC.', 'Plan de liquidación del concurso');
  if (pct == null) return r('duda', 'Sin valor de subasta', 'No se puede calcular el porcentaje.', '');
  const nv = senalesRegimen(l).nuevo, dias = nv === false ? '40 días' : nv === true ? '20 días' : '20 días (40 si el procedimiento es anterior a abril de 2025)';
  if (pct >= 70 - EPS) return r('bien', 'Remate directo a la mejor puja', `Iguala o supera el 70 % del valor de subasta: el letrado aprueba el remate. Tienes ${dias} para pagar el resto.`, 'art. 670.1 LEC');
  if (nv === false) {
    const t = 'Régimen anterior a la LO 1/2025. Por debajo del 70 %, el ejecutado tiene 10 días para presentar a alguien que mejore la puja (al menos el 70 % o lo que cubra la deuda) y, si no lo hace, el ejecutante tiene 5 días para quedarse el inmueble por el 70 % o por lo que se le deba, si es más que tu puja. ', art = 'art. 670.4 LEC (redacción anterior)';
    if (pct > 50 + EPS) return r('duda', 'Aprobación en suspenso', t + 'Si no pasa nada de eso, se aprueba tu puja porque supera el 50 % del valor de subasta.', art);
    if (rec && puja >= rec) return r('duda', 'Sólo porque cubre lo reclamado', t + `Aunque no supera el 50 %, se aprobaría porque cubre todo lo reclamado: ${eur(rec)} (${eur(deuda)} de principal y ${eur(ic)} previstos para intereses y costas). Esa previsión es provisional: si la liquidación sale por encima de tu puja, el ejecutante puede quedarse el inmueble por lo que se le debe; y el deudor puede pagar antes de la aprobación. Puja con margen.`, art);
    if (rec && puja >= deuda) return r('mal', 'No cubre lo reclamado', t + `Cubre el principal (${eur(deuda)}), pero no los ${eur(ic)} previstos para intereses y costas: sin superar el 50 %, el letrado decide y lo normal es que no se apruebe.`, art);
    if (deuda && puja >= deuda) return r('duda', 'Sólo porque cubre la deuda', t + `Aunque no supera el 50 %, se aprobaría si cubre todo lo reclamado (${eur(deuda)} más intereses y costas).`, art);
    return r('mal', 'Lo decide el letrado', t + 'Sin superar el 50 % ni cubrir la deuda, el letrado decide según las circunstancias: lo normal es que no se apruebe.', art);
  }
  const mejora = 'Por debajo del 70 %, el ejecutado tiene 10 días para presentar a alguien que pague al menos el 60 % o lo que cubra toda la deuda. ';
  if (vh === true) {
    if (pct < 60 - EPS) return r('mal', 'No se aprobaría: vivienda habitual', mejora + 'Al ser la vivienda habitual del deudor, nunca se aprueba por debajo del 60 %.', 'art. 670.3 LEC');
    let t = mejora + 'Siendo vivienda habitual, entre el 60 % y el 70 % sólo se aprueba si la puja cubre todo lo que se debe al ejecutante (principal, intereses y costas).';
    if (rec && puja < rec) return r('mal', 'Muy difícil que se apruebe', t + ` Tu puja no llega a lo reclamado con intereses y costas (${eur(rec)}).`, 'art. 670.3 LEC');
    if (deuda && puja < deuda) return r('mal', 'Muy difícil que se apruebe', t + ` Tu puja no llega ni a la cantidad reclamada (${eur(deuda)}).`, 'art. 670.3 LEC');
    return r('duda', 'Aprobación en suspenso: depende de la deuda', t, 'art. 670.3 LEC');
  }
  const notaVh = vh == null && l.tipo === 'Vivienda' ? ' (el anuncio no dice si es vivienda habitual: si lo fuera, el mínimo sube al 60-70 %)' : '';
  if (pct >= 50 - EPS) return r('duda', 'Aprobación en suspenso: diez días de mejora', mejora + 'Si nadie mejora, se aprueba tu puja porque llega al 50 % del valor de subasta' + notaVh + '.', 'art. 670.3 LEC');
  if (pct >= 40 - EPS) {
    let t = mejora + 'Entre el 40 % y el 50 % sólo se aprueba si tu puja cubre toda la deuda del ejecutante (con intereses y costas)';
    if (rec) t += `; lo reclamado es ${eur(rec)} con los intereses y costas previstos`;
    else if (deuda) t += `; la cantidad reclamada es ${eur(deuda)}, sin intereses ni costas`;
    return r((rec ? puja < rec : deuda && puja < deuda) ? 'mal' : 'duda', 'Sólo si cubre toda la deuda', t + notaVh + '.', 'art. 670.3 LEC');
  }
  return r('mal', 'Lo decide el letrado', mejora + 'Por debajo del 40 % el letrado decide según las circunstancias (conducta del deudor, otras vías de cobro, sacrificio para el deudor). Lo normal es que no se apruebe.', 'art. 670.3 LEC');
}
function cuotaItp(base, l, tipoManual) {
  if (tipoManual != null && tipoManual !== '') return base * tipoManual / 100;
  const t = D.itp[l.ccaa];
  if (!t) return base * .07;
  if (t.otros && l.tipo !== 'Vivienda') return base * t.otros / 100;
  if (l.ccaa === 'Castilla y León') return Math.min(base, 250000) * .08 + Math.max(0, base - 250000) * .10;
  for (const [hasta, tipo] of t.tramos) if (hasta == null || base <= hasta) return base * tipo / 100;
  return base * t.tramos[t.tramos.length - 1][1] / 100;
}
const FORAL = ['País Vasco', 'Navarra'];  // el valor de referencia del Catastro no se aplica allí
const gastosRegistro = p => Math.round(Math.min(3000, Math.max(600, p * .01)));
/* La puja con la que abre la calculadora: la tuya si la has tocado; si no, el 70 % o la mínima */
function pujaInicial(l) {
  const marca = k => (l.marcas || []).find(m => m.etiqueta === k)?.euros;
  return S.calc[l.uid]?.puja ?? marca('70 %') ?? marca('Mínima') ?? Math.ceil((l.valor || 0) * .7);
}
/* Lo que cuesta comprarla con lo apuntado en la calculadora de su ficha (igual que costeCompra en pintarFicha) */
function costeTotal(l, pujaBase = pujaInicial(l)) {
  const c = S.calc[l.uid] || {}, puja = Math.max(0, Math.round(pujaBase) || 0);
  const vref = FORAL.includes(l.ccaa) ? 0 : c.vref || 0, base = Math.max(puja, vref);
  const itp = cuotaItp(base, l, c.tipo), reg = c.notaria == null ? gastosRegistro(puja) : c.notaria;
  const extra = (c.cargas ?? l.cargas_importe ?? 0) + ['deudas', 'ibi', 'abogado', 'reforma', 'otros'].reduce((s2, k) => s2 + (c[k] || 0), 0);
  return { puja, itp, reg, extra, total: puja + itp + reg + extra, tuya: c.puja != null };
}

/* Veredicto de las cargas (certificación o tu nota simple): [clase, título, texto] y si hay ejecución que las cancele */
function veredictoCargas(l) {
  // Veredicto prudente: sólo «mal» cuando aparece algo que limita la compra; lo demás, a comprobar
  const V = {
    limpia: ['duda', 'La certificación no parece mencionar cargas anteriores', 'Dice que la finca está libre de cargas o sólo menciona la que se ejecuta. Es buena señal, pero confírmalo con una nota simple reciente: después de la certificación puede haberse inscrito algo.'],
    una: ['duda', 'Menciona una hipoteca o embargo', 'Puede ser la que se ejecuta (se cancela con la subasta) o una anterior, que seguiría y pagarías tú: mira en la certificación qué inscripción o anotación es la que se ejecuta.'],
    sin_asignar: ['duda', 'No se sabe qué certificación es la de este lote', 'La subasta tiene varios lotes y varias certificaciones que no dicen de qué lote son: abre la de esta finca con «Ver».'],
    varias: ['duda', 'Menciona más de una hipoteca o embargo', 'Pueden ser la misma hipoteca ampliada o modificada, o cargas distintas. Las posteriores a la que se ejecuta se cancelan; las anteriores seguirían y las pagarías tú. Mira el orden de las inscripciones.'],
    atencion: ['mal', 'Hay algo que puede limitar la compra', 'Vivienda protegida, usufructo, alquiler, condición resolutoria, prohibición de disponer, opción de compra o una demanda anotada: pueden limitar lo que haces con el inmueble o su precio. Léelo en la certificación.'],
    nada_claro: ['duda', 'No se ha podido sacar nada claro', 'La lectura automática no encuentra ninguna hipoteca ni embargo (como mucho, la afección fiscal) ni la frase «libre de cargas». Ábrela con «Ver» y léela.'],
    ilegible: ['duda', 'La certificación está escaneada', 'Es una imagen, así que no se puede leer automáticamente: ábrela con «Ver» y léela, o pide una nota simple.'],
    sin_certificacion: ['duda', 'No hay certificación de cargas entre los documentos', 'Pide una nota simple antes de pujar: es la única forma de saber qué cargas tiene.'],
    pendiente: ['duda', 'La certificación aún no se ha leído', 'Se leen poco a poco cada mañana. Mientras tanto, ábrela con «Ver».'],
    no_leida: ['duda', 'No se ha podido leer la certificación', 'El archivo no se ha podido abrir automáticamente: ábrelo con «Ver» o «Descargar» y léelo.'],
  };
  // Sin ejecución (voluntaria, notarial voluntaria, división de cosa común) las cargas no se cancelan
  const motivo = motivoSubasta(l), cd = l.cargas_doc;
  const sinEjecucion = l.clase === 'judicial_voluntaria' || ['notarial', 'voluntaria', 'division', 'gananciales'].includes(motivo.clave);
  if (sinEjecucion) {
    V.una = ['duda', 'Menciona una hipoteca o embargo', 'Aquí no se ejecuta ninguna deuda, así que seguiría después de la compra salvo que el edicto diga que se cancela: averigua cuánto queda por pagar.'];
    V.varias = ['duda', 'Menciona más de una hipoteca o embargo', 'Aquí no se ejecuta ninguna deuda, así que seguirían después de la compra salvo que el edicto diga que se cancelan (pueden ser la misma hipoteca modificada): averigua cuánto queda por pagar.'];
  }
  if (cd?.fuente === 'nota') {  // las cargas salen de tu nota simple: lo más reciente del Registro
    V.limpia = ['bien', 'Tu nota simple no menciona cargas anteriores', 'Dice que la finca está libre de cargas o sólo menciona la que se ejecuta. Si es reciente, es la mejor señal que puedes tener.'];
    V.una[2] = V.una[2].replace('en la certificación', 'en tu nota simple');
    V.atencion[2] = V.atencion[2].replace('en la certificación', 'en tu nota simple');
    V.nada_claro = ['duda', 'No se ha podido sacar nada claro de tu nota simple', 'La lectura automática no encuentra ninguna hipoteca ni embargo ni la frase «libre de cargas»: léela tú.'];
  }
  let [clase, titulo, texto] = cd ? V[cd.veredicto] || V.nada_claro : ['duda', 'El portal no publica documentos de esta subasta', 'Sin certificación no se puede saber qué cargas tiene: pide una nota simple antes de pujar.'];
  if (l.docs_con_usuario && (!cd || cd.veredicto === 'sin_certificacion')) texto += ' Puede estar en la información que el portal sólo enseña con usuario (en «Documentos»).';
  return { clase, titulo, texto, sinEjecucion };
}

/* ---------- ficha ---------- */
const NIVEL = { favor: 'A favor', preocupa: 'Lo que preocupa', comprobar: 'Falta comprobar', info: 'Para tener en cuenta' };
/* Las fichas completas van por provincia en datos/fichas/: se descargan al abrir la primera de cada una */
const DETALLES = {};
async function asegurarDetalle(l, otraVez) {
  if (l._completa || !l.detalle) return l;
  DETALLES[l.detalle] ??= cargar('datos/' + l.detalle + '?v=' + encodeURIComponent(D.generado || ''), 'ficha', otraVez)
    .catch(e => { delete DETALLES[l.detalle]; throw e; });
  let grupo;
  try { grupo = await DETALLES[l.detalle]; }
  catch (e) { if (otraVez) throw e; }
  if (!grupo?.[l.uid]) {
    // La lectura puede estar guardando los datos justo ahora: se espera un momento y se pide otra vez
    delete DETALLES[l.detalle];
    if (otraVez) throw Object.assign(new Error('Esta subasta ya no está en los datos actuales: puede haber cerrado o estar guardándose ahora mismo. Recarga la app en un minuto.'), { propio: true });
    await new Promise(r => setTimeout(r, 2000));
    return asegurarDetalle(l, true);
  }
  Object.assign(l, grupo[l.uid]); l._completa = true;
  return l;
}
function abrirFicha(l) {
  if (l._completa || !l.detalle) return pintarFicha(l);
  quitarMiniMapa();
  const f = $('#ficha');
  f.setAttribute('aria-label', 'Ficha: ' + l.titulo);
  f.innerHTML = `<div class="f-cab"><a class="icono" href="#${vistaActual}" id="f-volver" aria-label="Volver"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></a><span class="t sp">${esc(l.titulo)}</span></div>
    <p class="vacio" id="f-cargando">Cargando la ficha…</p>`;
  $('#f-volver').addEventListener('click', e => { e.preventDefault(); volver(); });
  f.classList.add('on'); document.body.style.overflow = 'hidden';
  asegurarDetalle(l).then(() => { if (location.hash.slice(1) === slug(l.uid)) pintarFicha(l); })
    .catch(e => {
      const c = $('#f-cargando'); if (!c) return;
      c.innerHTML = `${esc(e.propio ? e.message : /404/.test(e.message) ? 'La ficha se está guardando ahora mismo.' : 'No se pudo cargar la ficha: ¿hay conexión con el ordenador?')}<br><br><button class="boton" id="f-reintentar">Volver a intentarlo</button>`;
      $('#f-reintentar').onclick = () => abrirFicha(l);
    });
}
/* ---------- ficha: por qué se subasta, régimen, el bien, cargas, mercado de la zona y cómo seguir ---------- */

/* Por qué se subasta (el procedimiento que hay detrás) y qué conviene hacer en cada caso */
/* ¿Está ocupada? Lo que dicen el anuncio, el edicto y la certificación, juntos */
function ocupacionDe(l) {
  const cd = l.cargas_doc || {}, k = sinAcentos(l.posesion || ''), judicial = /^judicial/.test(l.clase || '');
  const avisos = (cd.avisos || []).map(sinAcentos), graves = (cd.graves || []).map(sinAcentos);
  const inquilino = /arrendad|inquilin|con derecho/.test(k) || avisos.some(x => /arrendamiento/.test(x));
  const libre = /sin ocupantes|desocupad|\blibre\b|vacia/.test(k.split('(')[0]) && !ocupada(l);  // no lo que va entre paréntesis
  const motivo = motivoSubasta(l).clave;
  let nivel = 'duda', titulo = 'No se sabe';
  if (ocupada(l)) { nivel = 'mal'; titulo = /sin derecho/.test(k) ? 'Ocupada por quien no tiene derecho a quedarse' : inquilino ? 'Con inquilino' : 'Ocupada'; }
  else if (inquilino) { nivel = 'mal'; titulo = 'Puede tener inquilino'; }
  else if (l.vh === true) { nivel = 'mal'; titulo = 'Lo normal es que viva el deudor'; }
  else if (libre) { nivel = 'bien'; titulo = 'El anuncio dice que está libre'; }
  const r = [];
  if (l.posesion) r.push(`El anuncio dice: «${l.posesion.replace(/\.$/, '')}».${!libre && !ocupada(l) && /no consta|desconoc/.test(k) ? ' «No consta» no quiere decir «libre».' : ''}`);
  else r.push('El anuncio no dice nada de la ocupación.');
  if (l.vh === true) r.push('Es la vivienda habitual del deudor: lo normal es que siga viviendo allí hasta que el juzgado le haga salir.');
  else if (l.vh === false && judicial) r.push('No es la vivienda habitual del deudor.');
  if (avisos.some(x => /arrendamiento/.test(x))) r.push('La certificación de cargas menciona un arrendamiento: puede haber un inquilino con contrato.');
  if (graves.some(x => /usufructo/.test(x))) r.push('Hay un usufructo: alguien puede tener derecho a vivir allí.');
  if (motivo === 'herencia') r.push('El dueño ha fallecido (se subasta su herencia): puede estar vacía o con familiares dentro.');
  if (cd.ejecutado_empresa) r.push('Se ejecuta a una empresa: si sigue siendo suya, no suele ser la casa de nadie, pero puede estar alquilada o vacía (o habérsela vendido a otros: mira quién es el dueño en la certificación).');
  const v = sinAcentos(l.visitable || '');
  if (v === 'si') r.push('Se puede visitar: pide cita y lo verás.');
  else if (v === 'no') r.push('No se puede visitar.');
  for (const f of (cd.ocupacion_edicto || []).slice(0, 2)) r.push(`El edicto${l.n_lotes > 1 ? ' (es de toda la subasta, puede hablar de otro lote)' : ''} dice: «${f.length > 220 ? f.slice(0, 220) + '…' : f}»`);
  const consejo = judicial
    ? 'Si está ocupada, quien compra en una subasta judicial pide al mismo juzgado que le dé la posesión, en el año siguiente a la adjudicación (art. 675 LEC). Cuenta con meses y ponlo en el precio. Pregunta al juzgado y mira el buzón y las luces.'
    : 'Quien subasta no suele desalojar: si está ocupada, tendrías que reclamar la posesión tú (con abogado). Pregunta antes a quien lleva la subasta y pásate por el edificio.';
  return { nivel, titulo, razones: r, consejo };
}
function ocupacionHtml(l) {
  const o = ocupacionDe(l), color = { mal: 'var(--mal)', duda: 'var(--duda)', bien: 'var(--ok)' }[o.nivel];
  return `<div class="tarjeta" id="f-ocupa"><h3>¿Está ocupada? <span style="color:${color}">${esc(o.titulo)}</span></h3>
    <ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">${o.razones.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="nota-peq" style="margin:8px 0 0">${esc(o.consejo)}</p></div>`;
}
/* Historial de la finca: otras subastas del mismo procedimiento, la misma referencia catastral o la misma finca */
function historiaHtml(l) {
  const h = (l.historia || []).filter(x => x && x.id);
  if (!h.length) return '';
  const POR = { procedimiento: 'mismo procedimiento', catastro: 'misma referencia catastral', finca: 'misma finca registral' };
  const linea = x => {
    const cerrada = x.fin && new Date(x.fin) < new Date();
    let est = { cancelada: 'Cancelada', suspendida: 'Suspendida', celebrandose: 'Abierta ahora', proxima: 'Abrirá pronto' }[x.estado] || '';
    if (x.estado === 'concluida' || (!est && cerrada)) est = x.sin_pujas ? 'Desierta (sin pujas)' : x.puja ? `Acabó con una puja de ${eur(x.puja)}${l.valor ? ` (${pctTxt(x.puja / l.valor * 100)} % del valor de ahora)` : ''}` : 'Cerrada';
    return `<li><a href="https://subastas.boe.es/detalleSubasta.php?idSub=${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${esc(x.id)}</a>${x.lote ? ` (lote ${esc(x.lote)})` : ''}${x.fin ? ` · ${cerrada ? 'cerró' : 'cierra'} el ${esc(fecha(x.fin).split(',')[0])}` : ''} · <b>${esc(est || 'Estado desconocido')}</b> <span style="opacity:.75">(${POR[x.por] || ''})</span></li>`;
  };
  const desiertas = h.filter(x => x.sin_pujas).length, caidas = h.filter(x => ['cancelada', 'suspendida'].includes(x.estado)).length;
  const abiertas = h.filter(x => ['celebrandose', 'proxima'].includes(x.estado)).length;
  const notas = [desiertas && 'Ya quedó desierta antes: puede que tampoco ahora haya postores, y eso ayuda a pujar bajo.',
    caidas && 'Antes se canceló o se suspendió: puede volver a pasar (el deudor paga, negocia o recurre).',
    abiertas && 'Está también en otra subasta abierta: mira las dos (puede ser otro acreedor sobre la misma casa).'].filter(Boolean);
  return `<div class="tarjeta" id="f-historia"><h3>Historial de la finca: ${h.length === 1 ? 'otra subasta' : h.length + ' subastas más'}</h3>
    <ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">${h.map(linea).join('')}</ul>
    ${notas.length ? `<p class="nota-peq" style="margin:8px 0 0">${esc(notas.join(' '))}</p>` : ''}
    <p class="nota-peq" style="margin:6px 0 0;opacity:.75">Del mismo procedimiento, buscadas en el portal por la cuenta del expediente; las demás, entre las que ha visto la app (más o menos el último año).</p></div>`;
}
/* Zona inundable (mapas del SNCZI, Ministerio) y certificado energético (registros abiertos): los consulta el PC (entorno.py) */
const LETRA_CEE = { A: ['#1f7a33', '#fff'], B: ['#3e8f2a', '#fff'], C: ['#9bbb2c', '#10230a'], D: ['#e8c11c', '#2b2400'], E: ['#e99a1b', '#2b1a00'], F: ['#d9531e', '#fff'], G: ['#b3242b', '#fff'] };
const letraCee = x => LETRA_CEE[x] ? `<b style="display:inline-block;min-width:1.6em;text-align:center;border-radius:4px;padding:0 4px;background:${LETRA_CEE[x][0]};color:${LETRA_CEE[x][1]}">${esc(x)}</b>` : '';
function inundaHtml(l) {
  const i = l.entorno?.inunda; if (!i) return '';
  const visor = '<a href="https://sig.mapama.gob.es/snczi/" target="_blank" rel="noopener">visor del SNCZI</a>';
  if (i.sin_punto) return `<div class="tarjeta" id="f-inunda"><h3>Zona inundable</h3><p class="nota-peq" style="margin:6px 0 0">La ubicación de esta subasta es aproximada (el pueblo o la calle, no la casa): no se ha podido mirar. Búscala en el ${visor}.</p></div>`;
  const cons = i.consultado ? ` Consultado el ${dia(i.consultado)}.` : '';
  if (!i.t) return `<div class="tarjeta" id="f-inunda"><h3>Zona inundable: no aparece</h3><p class="nota-peq" style="margin:6px 0 0">El punto de la casa no sale en las zonas inundables de los mapas oficiales (avenidas de 10, 100 y 500 años, de río y de mar). Ojo: sólo cubren los tramos estudiados; un arroyo pequeño o una calle que se encharca pueden no estar. Si está en una vaguada o junto a un cauce, pregunta a los vecinos.</p>
    <p class="nota-peq" style="margin:6px 0 0;opacity:.75">Sistema Nacional de Cartografía de Zonas Inundables (Ministerio para la Transición Ecológica), vía IDEE.${cons} Míralo en el ${visor}.</p></div>`;
  const nivel = i.t === 10 ? 'mal' : i.t === 100 ? 'mal' : 'duda';
  const prob = { 10: 'alta probabilidad (avenidas de las que se esperan cada 10 años)', 100: 'probabilidad media (cada 100 años)', 500: 'baja probabilidad (cada 500 años)' }[i.t];
  const deDonde = i.origen === 'marina' ? 'del mar' : i.origen === 'fluvial' ? 'del río' : 'del río y del mar';
  const calado = i.calado ? ` con unos ${num(i.calado, i.calado < 1 ? 2 : 1)} m de agua en ese punto` : '';
  const peor = i.calado500 && i.t < 500 ? ` En la de 500 años, unos ${num(i.calado500, i.calado500 < 1 ? 2 : 1)} m.` : '';
  return `<div class="tarjeta" id="f-inunda"><h3 style="color:var(--${nivel})">Zona inundable: ${prob}</h3>
    <p class="nota-peq" style="margin:6px 0 0">Según los mapas oficiales, el punto de la casa se inunda en una crecida ${deDonde}${i.t === 10 ? ' que puede llegar cualquier año' : ''}${calado}.${peor}</p>
    <ul class="nota-peq" style="padding-left:18px;margin:6px 0 0"><li>Mira en qué planta está: en un bajo o un sótano es lo que importa; en un tercero, casi nada (salvo el portal y el garaje).</li>
      <li>El seguro cubre la inundación a través del Consorcio, pero pregunta la prima y las franquicias antes de pujar.</li>
      <li>En zona inundable puede haber límites a obras, cambios de uso o nuevas viviendas en planta baja: pregúntalo en el ayuntamiento.</li></ul>
    <p class="nota-peq" style="margin:6px 0 0;opacity:.75">Sistema Nacional de Cartografía de Zonas Inundables (Ministerio para la Transición Ecológica), vía IDEE.${cons} Míralo en el ${visor}.</p></div>`;
}
function ceeHtml(l) {
  const c = l.entorno?.cee; if (!c) return '';
  const pie = `<p class="nota-peq" style="margin:6px 0 0;opacity:.75">Registro de certificados de eficiencia energética (${esc(c.fuente || '')})${c.consultado ? `, consultado el ${dia(c.consultado)}` : ''}.</p>`;
  if (c.sin_rc) return `<div class="tarjeta" id="f-cee"><h3>Certificado energético</h3><p class="nota-peq" style="margin:6px 0 0">Sin referencia catastral completa no se puede buscar en el registro.</p>${pie}</div>`;
  const madrid = /madrid/i.test(c.fuente || ''), solo2025 = madrid ? ', que en la Comunidad de Madrid sólo tiene los inscritos desde 2025' : '';
  if (c.piso) {
    const anos = c.piso.letra === 'G' && (c.piso.fecha || '') >= '2021-06-03' ? 5 : 10;  // RD 390/2021: el de letra G, 5 años (los de antes, 10)
    const caduca = c.piso.fecha && new Date(c.piso.fecha) < new Date(Date.now() - anos * 365.25 * 864e5);
    return `<div class="tarjeta" id="f-cee"><h3>Certificado energético: ${letraCee(c.piso.letra)}</h3>
      <p class="nota-peq" style="margin:6px 0 0">Consumo ${letraCee(c.piso.letra)}${c.piso.emisiones ? ` y emisiones ${letraCee(c.piso.emisiones)}` : ''}${c.piso.fecha ? `, inscrito el ${esc(fecha(c.piso.fecha).split(',')[0])}` : ''}.${caduca ? ` Tiene más de ${anos} años: ha caducado${anos === 5 ? ' (con letra G duran 5)' : ''}, y para venderla o alquilarla hará falta uno nuevo.` : ''}
      Va de A (la mejor) a G. ${'EFG'.includes(c.piso.letra) ? 'Es lo normal en pisos anteriores a 1980: ventanas, aislamiento o la caldera la mejoran, y hay ayudas para rehabilitar.' : 'Está mejor que la mayoría de pisos usados.'}</p>${pie}</div>`;
  }
  if (c.edificio?.n) {
    const ls = Object.entries(c.edificio.letras || {}).map(([k, n]) => `${letraCee(k)}${n > 1 ? ` ×${n}` : ''}`).join(' ');
    return `<div class="tarjeta" id="f-cee"><h3>Certificado energético: el del edificio</h3><p class="nota-peq" style="margin:6px 0 0">Este inmueble no aparece en el registro abierto${solo2025}, pero ${c.edificio.n === 1 ? 'otro del mismo edificio sí' : `${c.edificio.n} del mismo edificio sí`}: ${ls}. Lo más probable es que el suyo sea parecido.</p>${pie}</div>`;
  }
  return `<div class="tarjeta" id="f-cee"><h3>Certificado energético: no aparece</h3><p class="nota-peq" style="margin:6px 0 0">Ni este inmueble ni otros del edificio aparecen en el registro abierto${solo2025}. Puede tener uno inscrito antes o en otro registro: pregúntalo.</p>${pie}</div>`;
}
/* Qué hay cerca: lo más cercano de cada tipo en OpenStreetMap (Overpass), desde el móvil al abrir la ficha */
const CERCA = [
  ['tren', 'Tren, metro o tranvía', t => /^(station|halt|tram_stop)$/.test(t.railway || '') || t.station === 'subway' || t.public_transport === 'station', 'nwr[railway~"^(station|halt|tram_stop)$"]', 1500],
  ['bus', 'Parada de autobús', t => t.highway === 'bus_stop', 'node[highway=bus_stop]', 700],
  ['cole', 'Colegio o guardería', t => /^(school|kindergarten)$/.test(t.amenity || ''), 'nwr[amenity~"^(school|kindergarten)$"]', 1500],
  ['super', 'Supermercado', t => t.shop === 'supermarket', 'nwr[shop=supermarket]', 1500],
  ['salud', 'Centro de salud, hospital o consulta', t => /^(clinic|doctors|hospital)$/.test(t.amenity || '') || t.healthcare === 'centre', 'nwr[amenity~"^(clinic|doctors|hospital)$"]', 2500],
  ['farmacia', 'Farmacia', t => t.amenity === 'pharmacy', 'nwr[amenity=pharmacy]', 1500],
];
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const cercaPreciso = l => l.lat != null && /parcela|portal|calle|direccion/.test(sinAcentos(l.precision_geo));
function cercaHtml(l) {
  if (l.lat == null) return '';
  return `<div class="tarjeta" id="f-cerca"><h3>Qué hay cerca</h3><div id="cerca-res">${cercaPreciso(l) ? '<p class="nota-peq" style="margin:6px 0 0">Buscando en OpenStreetMap…</p>' : '<p class="nota-peq" style="margin:6px 0 0">La ubicación de esta subasta es aproximada (el pueblo, no la casa): las distancias no servirían.</p>'}</div></div>`;
}
// En el móvil sólo se guarda lo que se enseña (por tipo, el más cercano y cuántos hay): cabe poco y ahí vive también
// todo lo tuyo (favoritas, notas…). Lo de más de 30 días se borra al guardar; si no cabe, se borra todo lo de «cerca».
const CERCA_PREF = 'subastas-cerca:';
function guardarCerca(clave, valor) {
  const lim = Date.now() - 30 * 864e5, todas = () => { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(CERCA_PREF)) ks.push(k); } return ks; };
  try {
    for (const k of todas()) {
      let viejo = !k.startsWith(CERCA_PREF + 'v3:');
      if (!viejo) try { viejo = !(JSON.parse(localStorage.getItem(k))?.t > lim); } catch { viejo = true; }
      if (viejo) localStorage.removeItem(k);
    }
    localStorage.setItem(clave, valor);
  } catch {
    try { todas().forEach(k => localStorage.removeItem(k)); localStorage.setItem(clave, valor); } catch { /* sin sitio: no se guarda */ }
  }
}
async function cargarCerca(l) {
  const caja = () => $('#cerca-res');
  if (!caja() || !cercaPreciso(l)) return;
  const clave = `${CERCA_PREF}v3:${l.lat.toFixed(4)},${l.lon.toFixed(4)}`;
  let res = null;
  try { const c = JSON.parse(localStorage.getItem(clave) || 'null'); if (c && Date.now() - c.t < 30 * 864e5 && Array.isArray(c.r) && c.r.length === CERCA.length) res = c.r; } catch { /* sin caché */ }
  if (!res) {
    // cada tipo con su propia salida (hasta 400): con una sola, en el centro de una ciudad las primeras por número
    // podrían ser todas paradas y faltar el resto
    const q = `[out:json][timeout:25];${CERCA.map(([, , , sel, r], i) => `${sel}(around:${r},${l.lat},${l.lon})->.c${i};.c${i} out center tags 400;`).join('')}`;
    for (const ep of OVERPASS) {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
      try {
        const r = await fetch(ep, { method: 'POST', body: new URLSearchParams({ data: q }), signal: ctl.signal });
        if (!r.ok) continue;
        const js = await r.json();
        const els = (js.elements || []).map(e => ({ la: e.lat ?? e.center?.lat, lo: e.lon ?? e.center?.lon, t: e.tags || {} })).filter(e => e.la != null);
        res = CERCA.map(([, , es]) => {
          const xs = els.filter(e => es(e.t)).map(e => ({ d: distKm(l.lat, l.lon, e.la, e.lo) * 1000, nombre: e.t.name })).sort((a, b) => a.d - b.d);
          return { n: xs.length, d: xs[0] ? Math.round(xs[0].d) : null, nombre: typeof xs[0]?.nombre === 'string' ? xs[0].nombre.slice(0, 80) : null };
        });
        if (!js.remark) guardarCerca(clave, JSON.stringify({ t: Date.now(), r: res }));  // con «remark» (se agotó el tiempo) puede venir incompleto
        break;
      } catch { /* el siguiente servidor */ } finally { clearTimeout(t); }
    }
  }
  if (!caja()) return;
  if (!res) { caja().innerHTML = '<p class="nota-peq" style="margin:6px 0 0">No se ha podido consultar OpenStreetMap ahora mismo. Prueba más tarde.</p>'; return; }
  const distTxt = d => d < 1000 ? `${Math.round(d / 10) * 10} m` : `${num(d / 1000, 1)} km`;
  const filas = CERCA.map(([, nombre, , , radio], i) => {
    const x = res[i] || {}, min = x.d != null ? Math.max(1, Math.round(x.d * 1.25 / 80)) : 0;
    return `<div><small>${nombre}</small><span>${x.d != null ? `<b>${distTxt(x.d)}</b> · unos ${min} min a pie${x.nombre ? ` · ${esc(x.nombre)}` : ''}${x.n > 1 ? ` <span style="opacity:.7">(${x.n} en ${distTxt(radio)})</span>` : ''}` : `<span style="opacity:.75">Nada a menos de ${distTxt(radio)}</span>`}</span></div>`;
  });
  caja().innerHTML = `<div class="lista-def" style="margin-top:8px">${filas.join('')}</div>
    <p class="nota-peq" style="margin:6px 0 0;opacity:.75">Distancias en línea recta desde el punto de la casa (a pie, algo más). Datos de © colaboradores de OpenStreetMap: pueden faltar sitios.</p>`;
}
/* Tu nota simple o certificación desde el móvil: se sube a tu repositorio privado (papeles/) y el PC la lee */
function papelHtml(l) {
  const carpeta = 'la carpeta <b>notas</b> del PC (con el número de la subasta en el nombre)';
  if (!GH) return `<div class="tarjeta" style="margin-top:12px"><h3>¿Tienes la nota simple?</h3><p class="nota-peq" style="margin:6px 0 0">Déjala en PDF o en fotos en ${carpeta}. Para subirla desde aquí, conecta antes la copia con GitHub (Guardadas → «Copia de seguridad»).</p></div>`;
  return `<div class="tarjeta" style="margin-top:12px" id="papel"><h3>¿Tienes la nota simple?</h3>
    <p class="nota-peq" style="margin:6px 0 0">Sube la nota simple o la certificación de cargas (fotos de todas sus páginas o el PDF). Va a tu repositorio privado de GitHub (carpeta papeles) y se queda allí: bórrala cuando ya no la necesites. El PC la lee (con OCR si son fotos), te avisa al móvil y la ficha enseña las cargas al día siguiente. En la web sólo sale el tipo de carga, su importe y su fecha.</p>
    <label class="campo" style="margin-top:10px">Fotos o PDF<input type="file" id="papel-arch" accept="image/*,application/pdf" multiple></label>
    <button class="boton" id="papel-subir" style="margin-top:8px">Subir para que la lea el PC</button>
    <p class="nota-peq" id="papel-msg" style="margin:6px 0 0"></p></div>`;
}
const bufB64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
async function fotoReducida(file) {
  // como mucho 2400 px por lado, en JPEG: se lee igual de bien y sube mucho antes
  // Safari antiguo no entiende la opción: se prueba con ella, sin ella y, si no, con un <img>
  let bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
    || await createImageBitmap(file).catch(() => null);
  if (!bmp) {
    const url = URL.createObjectURL(file), img = new Image();
    try { img.src = url; await img.decode(); bmp = img; } catch { bmp = null; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  if (!bmp) throw new Error('No puedo abrir esa foto (si es HEIC, compártela como JPG)');
  const an = bmp.naturalWidth || bmp.width, al = bmp.naturalHeight || bmp.height;
  const k = Math.min(1, 2400 / Math.max(an, al)), c = document.createElement('canvas');
  c.width = Math.round(an * k); c.height = Math.round(al * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  return blob.arrayBuffer();
}
async function subirPapel(l) {
  const msg = t => { const m = $('#papel-msg'); if (m) m.textContent = t; };
  const files = [...($('#papel-arch')?.files || [])];
  if (!GH) return msg('Conecta antes la copia con GitHub.');
  if (!files.length) return msg('Elige las fotos o el PDF.');
  if (files.length > 20) return msg('Como mucho 20 fotos a la vez.');
  const g = GH, ahora = new Date(), p2 = n => String(n).padStart(2, '0');
  const sello = `${ahora.getFullYear()}${p2(ahora.getMonth() + 1)}${p2(ahora.getDate())}-${p2(ahora.getHours())}${p2(ahora.getMinutes())}${p2(ahora.getSeconds())}`;
  const carpeta = encodeURIComponent(l.id + (l.n_lotes > 1 && l.lote ? ` lote ${l.lote}` : ''));
  const ordenados = files.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
  $('#papel-subir').disabled = true;
  try {
    for (const [i, f] of ordenados.entries()) {
      msg(`Subiendo ${i + 1} de ${ordenados.length}…`);
      const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      if (pdf && f.size > 15e6) throw new Error('El PDF pasa de 15 MB');
      const datos = pdf ? await f.arrayBuffer() : await fotoReducida(f);
      const r = await ghFetch(g, `/contents/papeles/${carpeta}/${sello}-${i + 1}.${pdf ? 'pdf' : 'jpg'}`, { method: 'PUT',
        body: JSON.stringify({ message: `Papel de ${l.id}`, content: bufB64(datos) }) });
      if (!r.ok) throw new Error(errorGH(r.status));
    }
    msg('Subida. El PC la leerá en la próxima media hora (si está encendido) y te avisará al móvil.');
    $('#papel-arch').value = '';
  } catch (e) { msg(e.message || 'No se ha podido subir'); }
  finally { const b = $('#papel-subir'); if (b) b.disabled = false; }
}
function motivoSubasta(l) {
  const t = sinAcentos([l.tipo_subasta, l.expediente, l.titulo, l.descripcion, l.info_adicional, l.posesion, l.autoridad,
    ...(l.documentos || []).map(d => d.titulo)].join(' '));
  const c = l.clase || '', proc = l.cargas_doc?.procedimiento;
  const M = (clave, titulo, porque, estrategia) => ({ clave, titulo, porque, estrategia });
  if (c === 'concursal' || proc === 'concurso' || /subasta concursal|liquidacion concursal/.test(sinAcentos(l.tipo_subasta)))
    return M('concurso', 'Concurso de acreedores', 'El dueño (casi siempre una empresa o un autónomo) no puede pagar sus deudas y el juzgado de lo mercantil vende sus bienes para repartir el dinero entre los acreedores.', [
      'Habla con la administración concursal: es quien conoce el inmueble, enseña las visitas y sabe si hay ocupantes.',
      'En las ventas del concurso el juez suele mandar cancelar las cargas (art. 225 del Texto Refundido de la Ley Concursal), pero confírmalo en el plan de liquidación o en las condiciones de la subasta.',
      'Las reglas (depósito, plazos, si se aprueba por debajo de un precio) las pone el plan de liquidación: léelas antes de pujar.',
      'Suele haber menos competencia que en una subasta judicial normal: es buen sitio para pujas bajas, si las cargas se cancelan.']);
  if (proc === 'herencia' || (!proc && /herencia yacente|herederos? (desconocid|indeterminad|de )|causante|fallecid|caudal relicto|abintestato/.test(t)))
    return M('herencia', 'Herencia (el dueño ha fallecido)', 'El propietario falleció con deudas y nadie ha aceptado la herencia, o los herederos no se ponen de acuerdo: se subasta para pagar a los acreedores o para repartir.', [
      'Suele estar vacía, pero puede llevar años cerrada: cuenta con reforma, suministros dados de baja y deudas de comunidad e IBI (respondes de las de este año y los tres anteriores, y de cuatro años de IBI).',
      'Puede haber familiares con llaves o viviendo dentro: pregunta al juzgado por la posesión antes de pujar.',
      'Si los herederos no aparecen, el trámite puede alargarse; ten paciencia con la posesión y la inscripción.']);
  if (proc === 'division' || (!proc && /division de (la )?cosa comun|extincion (del )?condominio|division (judicial )?de (la )?(cosa|finca|herencia)/.test(t)))
    return M('division', 'División de cosa común (copropietarios que no se ponen de acuerdo)', 'Varios dueños (hermanos, exsocios, una herencia) no se ponen de acuerdo y el juzgado vende el inmueble para repartir el dinero.', [
      'No viene de una deuda: suele haber pocas cargas, pero léelas igualmente.',
      'Los propios copropietarios suelen pujar: espera competencia de alguien que conoce bien el inmueble.',
      'Si uno de ellos vive dentro, tendrá que irse cuando se adjudique, pero puede retrasarlo: pregunta al juzgado.']);
  if (proc === 'gananciales' || (!proc && /gananciales|sociedad conyugal|liquidacion del regimen economico|divorcio|separacion matrimonial/.test(t)))
    return M('gananciales', 'Reparto tras un divorcio (sociedad de gananciales)', 'Una pareja se separa y el juzgado vende el inmueble común para repartir su valor.', [
      'Suele haber una hipoteca pendiente: mira en las cargas si se cancela con la venta o sigue.',
      'Uno de los dos puede seguir viviendo dentro y pujar: espera competencia y pregunta por la posesión.']);
  if (c === 'notarial')
    return /extrajudicial|ejecucion (de la )?hipoteca|hipotec/.test(t)
      ? M('notarial_hip', 'Ejecución de hipoteca ante notario', 'El banco reclama una hipoteca impagada y, en vez de ir al juzgado, la ejecuta ante notario (venta extrajudicial).', [
        'Contacta con la notaría que la tramita: tiene la certificación de cargas y conoce el estado de ocupación.',
        'La hipoteca que se ejecuta y lo posterior se cancelan; lo anterior sigue.',
        'Si está ocupada, el notario no desaloja: tendrías que ir al juzgado (meses y abogado).'])
      : M('notarial', 'Subasta notarial voluntaria', 'El propio dueño (o varios) vende por subasta ante notario.', [
        'Pide a la notaría las condiciones: el vendedor puede fijar un precio mínimo o reservarse aceptar la puja.',
        'Al no venir de una deuda, suele estar libre de cargas y desocupada: confírmalo.']);
  if (c === 'aeat' || c === 'tributaria' || c === 'seguridad_social') {
    const quien = c === 'aeat' ? 'Hacienda (Agencia Tributaria)' : c === 'seguridad_social' ? 'la Seguridad Social' : 'una administración (impuestos, multas o tasas)';
    return M('administrativa', `Deudas con ${quien}`, `El dueño debe dinero a ${quien}, que embarga y subasta el inmueble para cobrar.`, [
      'Las cargas anteriores al embargo siguen después de la compra: es lo que más cuesta, mira bien la sección de cargas.',
      'La administración no desaloja a los ocupantes: si hay alguien, tendrías que ir al juzgado.',
      `Las reglas son las del Reglamento de Recaudación (o de la Seguridad Social), no las del juzgado: depósito, plazo de pago y si se admiten pujas bajas vienen en las condiciones del anuncio.`,
      `Contacto: ${l.autoridad || 'la oficina que la subasta'}${(l.autoridad_contacto || {})['Teléfono'] ? ', teléfono ' + l.autoridad_contacto['Teléfono'] : ''}.`]);
  }
  const deEscritura = sinAcentos(`${l.posesion || ''} ${l.titulo_juridico || ''}`);
  if ((proc === 'hipoteca' || (!proc && (/ejecucion hipotec|procedimiento hipotecario|\bejh\b/.test(t) ||
      /prestamo hipotecario|credito hipotecario|escritura (?:publica )?de hipoteca|garantia hipotecaria|debito hipotecario|hipotecariamente/.test(deEscritura)))) && c === 'judicial_apremio')
    return M('hipoteca', 'Ejecución de una hipoteca impagada', 'El dueño dejó de pagar la hipoteca y el banco (o el fondo que compró el préstamo) pide al juzgado que venda el inmueble.', [
      'Lo más habitual es que viva dentro el deudor: si es su vivienda habitual, el desalojo puede tardar y hay protecciones para familias vulnerables. Pregunta al juzgado.',
      `La hipoteca que se ejecuta y lo posterior se cancelan; las cargas anteriores siguen. ${l.deuda ? `Se reclaman ${eur(l.deuda_lote ?? l.deuda)}: si es más que el valor, el banco puede pujar fuerte para cobrar.` : ''}`,
      'El banco puede ceder el remate a un tercero: si gana él, a veces vende después el inmueble a buen precio.',
      'Si la mejor puja no llega al 70 %, el deudor tiene 10 días para presentar a alguien que la mejore: mira «Hasta dónde pujar».']);
  if (c === 'judicial_apremio' && proc !== 'embargo' && (proc || !/embargo|titulos? (no )?judicial|\betn?j\b|monitorio|cambiario/.test(t)))
    return M('judicial', 'Ejecución judicial (el anuncio no dice de qué)', 'Un juzgado vende el inmueble para pagar una deuda, pero el anuncio no dice si es una hipoteca impagada o un embargo. Lo dirá el edicto: ábrelo en la sección de documentos.', [
      'Si es una hipoteca impagada, lo más habitual es que viva dentro el deudor; si es un embargo, cuidado con las hipotecas anteriores, que seguirían.',
      'Pregunta al juzgado el tipo de procedimiento, si está ocupada y si hay cargas anteriores.',
      'Mira la certificación de cargas o pide una nota simple antes de pujar.']);
  if (c === 'judicial_apremio')
    return M('embargo', 'Embargo por una deuda', 'Un acreedor (una empresa, un particular, una comunidad de vecinos…) ganó un juicio o tiene un título y el juzgado subasta el inmueble para cobrar.', [
      'Lo más importante: si hay una hipoteca anterior al embargo, sigue viva y la pagas tú. Mira las cargas y pide la nota simple.',
      'La deuda que se reclama suele ser menor que el valor: el acreedor no tiene tanto interés en pujar alto.',
      'Pregunta al juzgado si está ocupada y por quién.']);
  if (c === 'judicial_voluntaria')
    return M('voluntaria', 'Subasta judicial voluntaria', 'Un juzgado vende el inmueble a petición de sus dueños o de quien lo administra (herencias, incapacitados, cosa común…), no por una deuda.', [
      'Suele estar libre de cargas y en buen estado legal, pero léelas igualmente.',
      'Pregunta al juzgado las condiciones: puede haber un precio mínimo o reservas para aprobar la venta.']);
  return M('otra', 'Subasta administrativa', 'Una administración vende un inmueble suyo o embargado.', ['Lee las condiciones del anuncio y pregunta a la autoridad que la gestiona.']);
}

/* ¿Antes o después de la LO 1/2025? Sólo afecta a las subastas judiciales (cambió la Ley de Enjuiciamiento Civil) */
function regimenLO(l) {
  const c = l.clase || '';
  if (!/^judicial/.test(c)) {
    const norma = c === 'notarial' ? 'la Ley Hipotecaria, la Ley del Notariado y las condiciones del notario' : c === 'concursal' ? 'el plan de liquidación del concurso y la Ley Concursal' : c === 'aeat' || c === 'tributaria' ? 'el Reglamento General de Recaudación' : c === 'seguridad_social' ? 'el Reglamento de Recaudación de la Seguridad Social' : 'sus propias normas';
    return { tipo: 'no', titulo: 'No le afecta la LO 1/2025', texto: `La Ley Orgánica 1/2025 cambió las subastas de los juzgados (la Ley de Enjuiciamiento Civil). Esta se rige por ${norma}.` };
  }
  const { senales, porAnuncio, porAnio, nuevo, dep, anuncioChoca } = senalesRegimen(l);
  const por = senales.length ? ` (lo dicen: ${senales.join(', ')})` : '';
  if (anuncioChoca)
    return { tipo: 'duda', titulo: 'Señales contradictorias sobre la LO 1/2025', texto: `El anuncio mezcla señales de los dos regímenes${por}: el depósito apunta a uno y las pujas al otro. Vale lo que diga el anuncio para pujar (depósito, si ves las pujas, prórroga); para el resto (plazo de pago, mínimos para aprobar el remate) pregunta al juzgado.` };
  if (porAnuncio != null && porAnio != null && porAnuncio !== porAnio)
    return { tipo: 'duda', titulo: 'Señales contradictorias sobre la LO 1/2025', texto: `El anuncio parece del régimen ${porAnuncio ? 'nuevo' : 'anterior'}, pero el expediente es de otro año${por}. Puede que el número sea el del pleito y la ejecución empezara después, o al revés: pregúntalo al juzgado, porque cambian el depósito, si ves las pujas, la prórroga y el plazo para pagar.` };
  if (c === 'judicial_voluntaria') return { tipo: nuevo == null ? 'duda' : nuevo ? 'nuevo' : 'anterior', titulo: `Subasta voluntaria${nuevo == null ? '' : nuevo ? ': reglas de la LO 1/2025' : ': reglas anteriores a la LO 1/2025'}`,
    texto: `La Ley de Jurisdicción Voluntaria remite a las reglas de subasta de la Ley de Enjuiciamiento Civil, que la LO 1/2025 cambió para los procedimientos iniciados desde el 3 de abril de 2025${por}. Aquí no hay acreedor ni deudor: lo que cuenta son las condiciones del edicto (depósito, precio mínimo y si el juzgado o los dueños tienen que aceptar la puja).` };
  if (nuevo === true) return { tipo: 'nuevo', titulo: 'Régimen nuevo: posterior a la LO 1/2025', texto: `Todo indica que el procedimiento empezó a partir del 3 de abril de 2025${por}. Pujas secretas hasta el final; 20 días naturales sin prórroga; la ley sube el depósito al 20 % (mínimo 1.000 €)${dep && Math.abs(dep - 20) > 1 ? `, aunque este anuncio pide el ${num(dep, 0)} %: vale lo que diga el anuncio` : ''}. El ejecutante puja como uno más y, si nadie puja, ya no puede quedarse el inmueble. Si la mejor puja llega al 70 % se aprueba; si no, el deudor tiene 10 días para presentar a alguien que pague más, y después se aprueba si pasa del 50 % (40 % si cubre la deuda) o, en la vivienda habitual del deudor, del 70 % (60 % si cubre la deuda). El resto se paga en 20 días.` };
  if (nuevo === false) return { tipo: 'anterior', titulo: 'Régimen anterior a la LO 1/2025', texto: `Todo indica que el procedimiento empezó antes del 3 de abril de 2025${por}, así que, según la disposición transitoria novena, siguen las reglas antiguas (algún juzgado aplica ya las nuevas: manda lo que diga el anuncio). Con las antiguas: pujas visibles; si alguien puja en la última hora, el cierre se retrasa; depósito del 5 %. Si nadie puja, el acreedor puede pedir quedarse el inmueble. Si la mejor puja no llega al 70 %, el deudor tiene 10 días para traer a alguien que la mejore, luego el acreedor 5 días para quedársela por el 70 % o por lo que se le deba, si es más que la mejor puja, y si no, se aprueba si pasa del 50 % o cubre lo reclamado (si no, decide el letrado); el resto se paga en 40 días.` };
  return { tipo: 'duda', titulo: 'No se puede saber si es anterior o posterior a la LO 1/2025', texto: `Depende de cuándo empezó el procedimiento (antes o después del 3 de abril de 2025)${por}. Pregúntalo al juzgado: cambian el depósito, si ves las pujas, la prórroga y el plazo para pagar.` };
}

/* Datos del Registro de la Propiedad a partir del texto de la inscripción */
function datosRegistro(t) {
  t = String(t || '');
  const g = re => (re.exec(t) || [])[1];
  const NUM = '(?:\\s*(?:n\\.?\\s?[ºo°]\\.?|n[uú]m\\.?|n[uú]mero)\\s*\\d+|\\s+\\d+)';
  const LUGAR = "[A-Za-zÁÉÍÓÚÑáéíóúñÀÈÒÏÜÇàèòïüç' \\-]+?";
  const reg = g(new RegExp(`((?:registro(?:\\s+(?:de\\s+la\\s+)?propiedad)?|registre(?:\\s+de\\s+la\\s+propietat)?)(?:${NUM})?\\s+(?:(?:de(?:l| la| los| las)?|d')\\s*${LUGAR}(?:${NUM})?|${LUGAR}(?:${NUM})?)(?=\\s*(?:[,.;:(]|$|\\s+(?:al|en|tomo|libro|folio|finca|con|inscripci|secci|foli|llibre|tom)\\b)))`, 'i'));
  const limpio = x => x && x !== '0' && !/^0+$/.test(x) ? x.replace(/\.$/, '') : null;
  return { registro: reg ? reg.replace(/\s+/g, ' ').trim() : null, tomo: limpio(g(/\btomo?[:\s]*(\d+(?:\.\d{3})*)/i)), libro: limpio(g(/\b(?:libro|llibre)[:\s]*(\d+(?:\.\d{3})*)/i)), folio: limpio(g(/\bfoli(?:o)?[:\s]*(\d+(?:\.\d{3})*)/i)),
    finca: limpio(g(/finca(?:\s+registral)?(?:\s+(?:n\.?\s?[ºo°]\.?|n[uú]m\.?|n[uú]mero))?[:\s]*(\d[\d./]*)/i)) };
}

/* Plano de parcelas del Catastro alrededor de un punto (WMS 1.1.1: el orden lon, lat que entiende el Catastro) */
const wmsCatastro = (lat, lon, r = 0.0012) => { const rx = r * 1.3 / Math.cos(lat * Math.PI / 180);
  return `https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=Catastro&STYLES=&SRS=EPSG:4326&BBOX=${lon - rx},${lat - r},${lon + rx},${lat + r}&WIDTH=780&HEIGHT=600&FORMAT=image/png`; };
const verPdf = url => 'https://docs.google.com/viewer?url=' + encodeURIComponent(url);

/* Precios de referencia por provincia (Ministerio de Vivienda): se cargan al abrir la ficha */
const PRECIOS = {};
function cargarPrecios(cp) {
  if (!cp) return Promise.resolve(null);
  return PRECIOS[cp] ||= fetch(`datos/precios/${encodeURIComponent(cp)}.json`, { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : null).catch(() => { delete PRECIOS[cp]; return null; });
}
function municipioDe(l, p) {
  if (!p) return null;
  const codIne = l.catastro?.cod_ine || l.cat?.ine, ine = codIne && String(codIne).padStart(5, '0');
  if (ine && p.municipios[ine]) return { cod: ine, ...p.municipios[ine] };
  const ART = /^(l'|la |el |los |las |les |els |a |o |os |as )/, ART_DETRAS = /,\s*(la|el|los|las|l'|a|o|os|as|les|els)$/;
  const nombres = x => sinAcentos(x).replace(ART_DETRAS, '').replace(ART, '').split(/\s*[\/-]\s*/)
    .map(n => n.replace(ART, '').replace(/\b(de|del|la|las|los|el|d')\s+/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const ALIAS = { renteria: 'errenteria', errenteria: 'renteria', 'san sebastian': 'donostia', donostia: 'san sebastian', gasteiz: 'vitoria', vitoria: 'gasteiz', 'la coruna': 'coruna', rozas: 'rozas madrid', 'rozas madrid': 'rozas' };
  const mios = new Set(nombres(l.localidad).flatMap(n => [n, ALIAS[n]].filter(Boolean)));
  for (const [cod, m] of Object.entries(p.municipios))
    if (nombres(m.nombre).some(n => mios.has(n))) return { cod, ...m };
  return null;
}
const metros = l => {
  const cat = l.catastro?.compartida ? {} : l.catastro || {};  // la referencia es también de otro lote: sus metros no valen
  const propias = (cat.lcons || []).filter(x => !/COMUNES/i.test(x.uso || ''));
  const deVivienda = l.tipo === 'Vivienda' ? propias.filter(x => /VIVIENDA/i.test(x.uso || '')) : [];
  const priv = (deVivienda.length ? deVivienda : propias).reduce((s, x) => s + (x.m2 || 0), 0);
  const sup = l.superficies || {}, minimo = l.tipo === 'Vivienda' ? 25 : 8;
  if (/solar|terreno|parcela|rustic|finca/i.test(l.tipo || '') && sup.solar >= minimo) return sup.solar;  // un terreno: su superficie
  if (priv >= minimo) return priv;
  if (cat.sfc >= minimo) return cat.sfc;
  const util = sup.util || sup.utiles;
  const anuncio = sup.construida >= minimo && !(util > sup.construida) ? sup.construida : util >= minimo ? util : sup.aprox >= minimo ? sup.aprox : null;
  if (anuncio) return anuncio;
  // si no, lo que diga el anuncio: «superficie construida de 88,16 m2», «ochenta metros cuadrados» no (sólo cifras)
  const t = `${l.descripcion || ''} ${l.resumen || ''}`;
  const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d{1,5}(?:[.,]\\d{1,2})?)';  // «1.169 m2», «88,16 m2»
  const m = new RegExp(`(?:construid[ao]s?|[uú]til(?:es)?|superficie|mide)[^.;]{0,40}?${NUM}\\s*(?:m2|m²|mts?\\.?2?|metros\\s+cuadrados)`, 'i').exec(t)
    || new RegExp(`${NUM}\\s*(?:m2|m²|metros\\s+cuadrados)`, 'i').exec(t);
  const v = m ? parseFloat(m[1].replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.')) : null;
  return v >= minimo && v <= 5000 ? v : null;
};
/* Qué parte del inmueble se subasta: 1 entero; 0,5 la mitad…; null si es una parte que no se puede valorar así */
function cuotaDe(l) {
  const bruto = sinAcentos(`${l.titulo || ''} ${l.descripcion || ''} ${l.resumen || ''} ${l.titulo_juridico || ''}`);
  // fuera las cuotas que no son de lo que se subasta: «mitad indivisa del patio de luces», «cuota indivisa en el solar y
  // elementos comunes», «participación indivisa … que se concreta en la plaza nº 5», «ob rem»
  const t = bruto.replace(/[^.;]{0,150}(?:indivis|ava parte|avas partes|%)[^.;]{0,150}/g, f =>
    /patio|solar|elementos? comun|zonas? comun|ob rem|se concreta|derecho (?:al|de) uso|plaza|aparcamiento|trastero|vinculad|anej|cuota de participacion|en relacion al valor|piscina|ajardinad|deportiv|sobre la finca registral|sobre la finca n/.test(f) ? ' ' : f);
  if (/nuda propiedad|usufructo|multipropiedad|aprovechamiento por turno|derechos? hereditari/.test(t)) return null;
  const pct = /(?:^|[^\d.,])(\d{1,3}(?:[.,]\d+)?)\s*%\s*(?:del?\s+)?(?:(?:la|el)\s+)?(?:pleno\s+dominio|plena\s+propiedad|propiedad|proindiviso|de\s+la\s+(?:finca|vivienda))/.exec(t);
  if (pct) { const v = parseFloat(pct[1].replace(',', '.')); if (v >= 99.9) return 1; if (v > 0) return v / 100; }
  const frac = /(\d{1,3})\s*\/\s*(\d{1,4})\s*(?:ava\s+|avas\s+)?(?:parte|partes|indivisa|del pleno|de la)/.exec(t);
  if (frac && +frac[2] > +frac[1]) return +frac[1] / +frac[2];
  for (const [re, v] of [[/mitad indivisa|una mitad/, .5], [/tercera parte|un tercio/, 1 / 3], [/cuarta parte|una cuarta/, .25], [/quinta parte/, .2], [/sexta parte/, 1 / 6], [/octava parte/, .125]])
    if (re.test(t)) return v;
  if (/parte indivisa|participacion indivisa|cuota indivisa|proindiviso/.test(t)) return null;
  return 1;
}
/* El alquiler no crece en proporción a los m²: un piso el doble de grande no se alquila por el doble */
const escalaM2 = (m2, m2ref) => m2 && m2ref ? Math.pow(m2 / m2ref, .85) : 1;
const distKm = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };
/* Cuota de IRPF de la base del ahorro (escala estatal + autonómica general desde 2025; las forales son otras) */
// Escalas de la base del ahorro de 2026 (la ganancia de vender un inmueble va ahí): territorio común (estatal +
// autonómica, igual en todas las comunidades), País Vasco (Gipuzkoa, Bizkaia y Álava, nueva desde 2026) y Navarra.
// Se cuenta como si fuera tu única renta del ahorro del año.
const ESCALAS_AHORRO = {
  comun: { nombre: 'resto de España', t: [[6000, 19], [50000, 21], [200000, 23], [300000, 27], [Infinity, 30]] },
  vasco: { nombre: 'País Vasco', t: [[7500, 19], [15000, 20], [30000, 22], [50000, 24], [90000, 25.5], [120000, 26], [240000, 26.5], [300000, 27], [Infinity, 28]] },
  navarra: { nombre: 'Navarra', t: [[6000, 20], [10000, 22], [15000, 24], [200000, 26], [300000, 27], [Infinity, 28]] },
};
function irpfAhorro(b, territorio = 'comun') {
  let q = 0, ant = 0;
  for (const [hasta, t] of (ESCALAS_AHORRO[territorio] || ESCALAS_AHORRO.comun).t) { if (b > ant) q += (Math.min(b, hasta) - ant) * t / 100; ant = hasta; }
  return Math.max(0, q);
}

/* Precios y alquileres de referencia de su municipio (precios/<provincia>.json): lo usan la ficha y la lista
   (rentabilidad). cat: el Catastro de la ficha; en la lista, l.cat trae el código INE, el uso y el tipo de finca */
function refPrecios(l, p, m2, cat = l.catastro) {
  const mun = municipioDe(l, p), unif = /unifamiliar|chalet|casa|adosad/i.test(`${l.tipo} ${l.titulo} ${cat?.tipo_finca || l.cat?.tf || ''}`) && !/piso|vivienda en (bloque|edificio)/i.test(l.titulo || '');
  const al = mun && (unif ? mun.unifamiliar || mun.colectiva : mun.colectiva || mun.unifamiliar);
  const m2Prov = p.tasado?.m2, alqM2 = al?.m2 ? al.med / al.m2 : null;
  const factor = alqM2 && p.alquiler_m2_provincia ? Math.min(1.8, Math.max(.5, alqM2 / p.alquiler_m2_provincia)) : null;
  let ref = m2Prov ? { m2Prov, periodo: p.tasado.periodo, municipio: mun?.nombre, factor, m2Est: Math.round(m2Prov * (factor || 1)), anioAlq: mun?.anio,
    hayAlq: !!al, renta: al && m2 ? { med: al.med * escalaM2(m2, al.m2), p25: (al.p25 || al.med) * escalaM2(m2, al.m2), p75: (al.p75 || al.med) * escalaM2(m2, al.m2) } : null } : null;
  // Hacienda (IRPF): valor de referencia del Catastro y alquiler de los pisos alquilados, por código postal en las ciudades
  // grandes y por municipio en los de más de 20.000 habitantes (no hay en el País Vasco ni en Navarra)
  const A = p.aeat, fila = A && (A.cp?.[l.cp] ? ['cp', A.cp[l.cp]] : mun && A.mun?.[mun.cod] ? ['mun', A.mun[mun.cod]] : null);
  if (ref && fila && Array.isArray(A.campos)) {
    const o = Object.fromEntries(A.campos.map((k, i) => [k, typeof fila[1][i] === 'number' ? fila[1][i] : null]));
    ref.aeat = { nivel: fila[0], anio: A.anio, alq: o.alq, alqN: o.alq_nuevos, m2: o.m2, m2N: o.m2_nuevos, vref: o.vref, rent: o.rent, rentN: o.rent_nuevos };
    ref.municipioAeat = mun?.nombre || l.localidad;
    if (o.vref && o.m2 && o.m2 >= 20) {
      const vrefM2 = o.vref / o.m2;  // el valor de referencia es el 90 % del valor de mercado que calcula el Catastro
      // el valor de referencia de un año lo fija el Catastro el otoño anterior, con compraventas anteriores: se actualiza desde ese año
      const base = p.tasado?.anual?.[String(A.anio - 1)] ? A.anio - 1 : A.anio, anual = p.tasado?.anual?.[String(base)], sube = anual ? m2Prov / anual : 1;
      ref.aeat.vrefM2 = vrefM2; ref.aeat.base = base;
      ref.aeat.sube = sube >= .8 && sube <= 1.8 ? sube : 1;
      ref.m2Est = Math.round(vrefM2 / .9 * ref.aeat.sube);
      ref.deAeat = true;
    }
  }
  // País Vasco: compraventas inscritas en el Registro (Gobierno Vasco, ECVI), del municipio o de su área funcional
  if (ref && !ref.deAeat && esObj(p.eus) && esObj(p.eus.mun)) {
    const e = municipioDe(l, { municipios: p.eus.mun }), r = e || (p.eus.resto?.m2 ? { m2: p.eus.resto.m2, tipo: p.eus.resto.tipo, nivel: 'resto', zona: l.provincia } : null);
    if (r && r.m2 > 300 && r.m2 < 20000) {
      const factor = r.nivel === 'area' && typeof r.factor === 'number' && r.factor >= .75 && r.factor <= 1.3 ? r.factor : null;
      const sin = Array.isArray(r.sin) ? r.sin.filter(x => typeof x === 'string').slice(0, 8) : null;
      const propia = Math.round(r.m2 * (factor || 1));
      // Sin dato del propio municipio, la otra estimación (tasación de la provincia ajustada por su alquiler) también
      // cuenta: si sale más baja, las cuentas usan esa, para no sobrevalorar (un área junta pueblos muy distintos)
      const otra = r.nivel !== 'municipio' && ref.factor ? ref.m2Est : null;
      ref.eus = { m2: r.m2, tipo: r.tipo, nivel: r.nivel, zona: r.zona, nombre: e?.nombre || l.localidad, periodo: p.eus.periodo, factor, sin, propia,
        otra: otra && otra < propia * .97 ? otra : null };
      ref.m2Est = ref.eus.otra || propia;
      if (ref.eus.otra) ref.rango = [ref.eus.otra * .9, propia * 1.1];  // entre las dos que se enseñan
      ref.deEus = true;
    }
  }
  return ref;
}
/* El alquiler estimado con los de referencia (igual en la ficha y en la lista). Si el valor estimado no cuadra con el de
   subasta, los m² seguramente no son los de la vivienda: no se estima */
function rentaDeRef(ref, m2, valor, sirve) {
  const renta = ref?.renta, ae = ref?.aeat, rentaAeat = ae?.alqN && ae?.m2N && m2 ? ae.alqN * escalaM2(m2, ae.m2N) : null;
  const estV = ref?.m2Est && m2 ? ref.m2Est * m2 : null, rara = !!(estV && valor && (estV > valor * 3 || estV < valor / 3));
  const estimada = sirve && !rara ? Math.round((rentaAeat || renta?.med || 0) / 10) * 10 || null : null;
  return { renta, ae, rentaAeat, estV, rara, estimada };
}
/* En la lista: ¿se puede estimar su alquiler? Una vivienda entera, libre (no protegida), con el uso del Catastro si lo hay */
function sirveAlquiler(l) {
  const usoCat = sinAcentos(l.catastro?.uso || l.cat?.uso || '');
  const vpo = l.vpo || (l.cargas_doc?.graves || []).includes('Vivienda protegida') || /proteccion oficial|vivienda protegida|\bv\.?p\.?o\.?\b|precio tasado/.test(sinAcentos(`${l.titulo} ${l.descripcion || ''}`));
  return l.tipo === 'Vivienda' && (!usoCat || /residencial|vivienda/.test(usoCat)) && (l.derecho || 'pleno') === 'pleno' && cuotaDe(l) === 1 && !vpo;
}
/* Cuota mensual de un préstamo a cuota fija (sistema francés) */
const cuotaPrestamo = (P, interes, anios) => { const i = interes / 100 / 12, n = Math.round(anios * 12); return i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n; };
/* La puja con que se comparan en la lista (cuota y rentabilidad): la tuya si la has puesto; si no, el 70 % del valor. No la
   mínima, que en Hacienda o la Seguridad Social suele ser un 10 % del valor y nadie gana con ella */
function pujaLista(l) {
  const tuya = S.calc[l.uid]?.puja; if (tuya != null) return tuya;
  const marca = (l.marcas || []).find(m => m.etiqueta === '70 %')?.euros;
  return marca ?? (l.valor ? Math.ceil(l.valor * .7) : (l.marcas || []).find(m => m.etiqueta === 'Mínima')?.euros ?? null);
}
/* Tu hipoteca de la lista (Más filtros): préstamo sobre esa puja */
function hipotecaLista(l) {
  const h = S.fin; if (!(h.pct > 0)) return null;
  const puja = Math.max(0, Math.round(pujaLista(l)) || 0), P = Math.round(puja * h.pct / 100);
  return P > 0 ? { P, cuota: cuotaPrestamo(P, h.int, h.anios) } : null;
}
/* Rentabilidad para ordenar la lista: alquiler de referencia × 11 meses − 15 % de gastos, sobre lo que cuesta comprarla
   (costeTotal: puja, ITP, registro y lo apuntado en su ficha). Con hipoteca, lo que queda tras la cuota sobre lo que pones tú */
function rentabDe(l) {
  if (!(l.uid in RENTAB)) {
    const p = l.cod_prov ? PRECIOS_LISTOS[l.cod_prov] : null;
    if (p === undefined) return undefined;  // aún cargando
    const ref = p && sirveAlquiler(l) ? refPrecios(l, p, l.m2, null) : null;
    RENTAB[l.uid] = ref ? rentaDeRef(ref, l.m2, l.valor, true).estimada : null;
  }
  const mes = RENTAB[l.uid]; if (!mes) return null;
  const base = pujaLista(l); if (!(base > 0)) return null;
  const total = costeTotal(l, base).total, neto = mes * 11 - mes * 12 * .15, h = hipotecaLista(l);
  if (!(total > 0)) return null;
  if (!h) return { mes, r: neto / total, conHip: false };
  const propio = total - h.P + 600;  // los gastos del préstamo (tasación, apertura), como en la ficha
  return propio > 0 ? { mes, r: (neto - h.cuota * 12) / propio, conHip: true } : null;
}
function cargarPreciosLista(lotes) {
  const faltan = [...new Set(lotes.map(l => l.cod_prov).filter(c => c && !(c in PRECIOS_LISTOS)))];
  return Promise.all(faltan.map(c => cargarPrecios(c).then(p => { PRECIOS_LISTOS[c] = p || null; })));
}
function pintarFicha(l) {
  quitarMiniMapa();
  marcarVista(l.uid);
  if (S.favs.includes(l.uid) || S.fases[l.uid]) setTimeout(refrescarVivo, 0);
  const f = $('#ficha');
  const q = quedan(l.fin), c = l.riesgos.cuenta, cat = l.catastro;
  const calc = S.calc[l.uid] || {};
  const pujaIni = pujaInicial(l);
  const tipoAuto = pctN(l.itp.tipo);
  const grupos = ['favor', 'preocupa', 'comprobar'].map(n => {
    const ps = l.riesgos.puntos.filter(p => p.nivel === n);
    return ps.length ? `<div class="grupo-r ${n}" id="g-${n}"><h4>${NIVEL[n]}</h4>${ps.map(p => `<div class="punto"><b>${esc(p.titulo)}</b><p>${esc(p.texto)}</p></div>`).join('')}</div>` : '';
  }).join('');
  const detalle = l.riesgos.puntos.map(p => `<div class="punto" style="border-bottom:1px solid var(--line);padding:10px 0"><b><i class="dot ${p.nivel === 'info' ? '' : p.nivel}" style="${p.nivel === 'info' ? 'background:var(--dusk)' : ''}"></i> ${esc(p.titulo)}</b><p>${esc(p.texto)}</p>
    ${p.valor ? `<div class="cita">«${esc(p.valor)}»<small>${p.fuente === 'catastro' ? 'Del Catastro' : p.fuente === 'tasacion' ? 'De la tasación del juzgado (lectura automática)' : p.fuente === 'edicto' ? 'Del edicto' : `Del campo «${esc(p.campo)}» ${p.campo === 'Documentos' ? 'de la ficha' : 'del anuncio'}`}</small></div>` : ''}</div>`).join('');
  const privativa = cat?.lcons?.filter(x => !/COMUNES/i.test(x.uso)).reduce((s, x) => s + (x.m2 || 0), 0);
  const plantas = {};
  (cat?.parcela || []).forEach(u => (plantas[u.planta ?? ''] ||= []).push(u));
  const miCar = cat?.rc?.slice(14, 18);
  const grande = (cat?.parcela || []).length > 40;
  const p3d = plantasDe(l);
  const sobre = p3d.nums.filter(n => n >= 0 && n < (cat?.edificio_plantas || 0)), bajo = p3d.nums.some(n => n < 0);
  const textoPl = xs => xs.length === 1 ? `la planta ${esc(xs[0])}` : `las plantas ${xs.slice(0, -1).map(esc).join(', ')} y ${esc(xs[xs.length - 1])}`;
  const tresD = cat?.edificio && !enClaude ? `<div class="tarjeta"><h3>El edificio en 3D</h3><p class="nota-peq">Volumen del Catastro: ${cat.edificio_plantas ? `${cat.edificio_plantas} ${cat.edificio_plantas === 1 ? 'planta' : 'plantas'} sobre rasante` : 'sin plantas sobre rasante (se dibuja sólo la huella en el suelo)'}.
    ${p3d.todo ? `<b style="color:var(--duda)">En amarillo</b>, todo el edificio: se subasta entero.` : !p3d.textos.length ? 'El Catastro no dice en qué planta está lo que se subasta.' : sobre.length ? `<b style="color:var(--duda)">En amarillo</b>, ${textoPl(p3d.textos.filter((t, i) => p3d.nums[i] >= 0 && p3d.nums[i] < (cat.edificio_plantas || 0)))}, donde está lo que se subasta${bajo ? ' (y otra parte bajo rasante, que no se ve)' : ''}; el resto del edificio se ve transparente. El Catastro no publica dónde está cada piso dentro de la planta, así que se marca la planta entera: en «Explorar el edificio» ves cuántos inmuebles hay en ella y cuál es el tuyo.` : p3d.nums.some(n => n >= 0) ? `El Catastro pone lo que se subasta en ${textoPl(p3d.textos)}, que no sale en el volumen del edificio: no se puede marcar.` : `Lo que se subasta está bajo rasante (${textoPl(p3d.textos)}): en la vista sólo se ve lo de encima.`}
    ${matchMedia('(pointer: coarse)').matches ? 'Gira y acerca con dos dedos.' : 'Gira con el botón derecho del ratón o con Ctrl y arrastrar.'}</p><div class="v3d" id="v3d"><button class="boton" id="b-3d">Ver el edificio en 3D</button></div></div>` : '';
  const edificio = Object.keys(plantas).length && (cat.parcela.length > 1) ? `<div class="tarjeta"><${grande ? 'details class="desp"><summary' : 'h3'}>Explorar el edificio${grande ? ` (${cat.parcela.length} inmuebles)</summary>` : '</h3>'}<p class="nota-peq">Inmuebles de la parcela según el Catastro, planta a planta. En amarillo, el que se subasta.</p>
    <div class="edificio">${Object.keys(plantas).sort((a, b) => (parseInt(b) || 0) - (parseInt(a) || 0)).map(p => `<div class="planta"><small>${p && p !== 'null' ? 'Pl. ' + esc(p) : 'Sin planta'}</small><div class="uds">${plantas[p].sort((a, b) => (a.puerta || '').localeCompare(b.puerta || '')).map(u => `<span class="ud ${u.car === miCar ? 'esta' : ''}" title="${esc(u.uso)} · ${u.m2} m²">${esc(u.puerta || '')}<br>${u.m2} m²</span>`).join('')}</div></div>`).join('')}</div>${grande ? '</details>' : ''}</div>` : '';
  const en = l.enlaces || {};
  const enlaces = [
    cat?.url_fachada && ['Foto de fachada (Catastro)', cat.url_fachada], en.street_view && ['Vista de calle', en.street_view],
    en.google_maps && ['Google Maps', en.google_maps], en.apple_maps && ['Apple Maps', en.apple_maps],
    l.lat && l.lon && ['Plano de parcelas (Catastro)', wmsCatastro(l.lat, l.lon)],
    cat?.rc && ['Visor del Catastro', 'https://www1.sedecatastro.gob.es/Cartografia/mapa.aspx?refcat=' + encodeURIComponent(cat.rc.slice(0, 14))],
    en.catastro_sede && ['Ficha en el Catastro', en.catastro_sede],
  ].filter(Boolean);
  const campos = Object.entries(l.campos || {}).filter(([k, v]) => v);
  const historial = historialHtml(l);
  const contacto = l.autoridad_contacto || {};
  const estadoDoc = d => {
    const x = (l.cargas_doc?.documentos || []).find(y => y.url === d.url);
    if (!x?.leido) return x?.clase === 'cargas' ? `Certificación de cargas · ${x.fallo ? 'no se ha podido leer' : 'aún sin leer'}` : x?.clase === 'tasacion' ? 'Tasación del perito · aún sin leer' : '';
    if (x.no_pdf) return 'No es un PDF: ábrelo con «Descargar»';
    const pag = `${x.paginas || '?'} págs.`, que = x.clase === 'cargas' ? 'Certificación de cargas · ' : x.clase === 'tasacion' ? 'Tasación del perito · ' : '';
    if (x.ocr) return que + pag + ' · escaneado, leído con OCR: puede tener errores' + (x.parcial ? ' (no todas las páginas)' : '');
    return que + (x.con_texto ? pag + (x.parcial ? ' · algunas páginas escaneadas' : '') : pag + ' · escaneado: hay que leerlo a mano');
  };
  const docs = (l.documentos || []).map(d => `<div class="doc-fila"><div class="doc-t"><b>${esc(d.titulo || 'Documento')}</b><small>${esc(estadoDoc(d))}</small></div>
    <div class="doc-b"><a class="boton" href="${esc(verPdf(d.url))}" target="_blank" rel="noopener">Ver</a><a class="boton" href="${esc(d.url)}" download rel="noopener">Descargar</a></div></div>`).join('');
  const motivo = motivoSubasta(l), regimen = regimenLO(l), dr = datosRegistro(l.inscripcion), cd = l.cargas_doc;
  const filaBien = (k, v) => v ? `<div><small>${k}</small><span>${esc(v)}</span></div>` : '';
  // Año del edificio de esa dirección (servicios de edificios del Catastro, también los forales) cuando el Catastro no da el del piso
  const ob = !cat?.ant && l.obra?.ant ? l.obra : null;
  const obAnio = ob ? (ob.ant_fin && ob.ant_fin !== ob.ant ? `${ob.ant}–${ob.ant_fin}` : String(ob.ant)) : '';
  const obEdad = ob ? new Date().getFullYear() - ob.ant : 0;
  const obEdadFin = ob?.ant_fin && ob.ant_fin !== ob.ant ? new Date().getFullYear() - ob.ant_fin : null;
  const obFuente = ob ? (/^Direcci/.test(ob.fuente || '') ? 'la ' : 'el ') + (ob.fuente || 'Catastro') : '';
  const sup = metros(l);
  const bien = `<div class="tarjeta lista-def"><h3>El bien</h3>
    ${filaBien('Referencia catastral', l.rc?.texto || cat?.rc)}${filaBien('IDUFIR / CRU', l.idufir)}
    ${filaBien('Dirección', l.direccion)}${filaBien('Código postal', l.cp)}${filaBien('Municipio', l.localidad)}${filaBien('Provincia', l.provincia)}
    ${filaBien('Registro de la Propiedad', dr.registro)}${filaBien('Finca registral', dr.finca)}${filaBien('Tomo / libro / folio', [dr.tomo, dr.libro, dr.folio].some(Boolean) ? [dr.tomo || '—', dr.libro || '—', dr.folio || '—'].join(' / ') : '')}
    ${filaBien('Inscripción (tal cual)', !dr.registro ? l.inscripcion : '')}
    ${filaBien('Superficie', sup ? num(sup) + ' m²' + (cat?.lcons?.length && !cat.compartida ? ' (Catastro, sin zonas comunes)' : '') : '')}${filaBien('Uso y año (Catastro)', cat?.uso ? `${cat.uso}${cat.ant ? ' · ' + cat.ant : ''}` : '')}${filaBien('Año del edificio', ob ? `${obAnio} (${ob.fuente || 'Catastro'})` : '')}
    ${filaBien('Tipo de finca', cat?.tipo_finca)}${filaBien('Título jurídico', l.titulo_juridico)}
    ${filaBien('Situación posesoria', l.posesion)}${filaBien('Visitable', l.visitable)}${filaBien('Vivienda habitual del deudor', l.vh === true ? 'Sí' : l.vh === false ? 'No' : '')}
    ${filaBien('Cargas (según el anuncio)', l.cargas)}</div>`;
  const vc = veredictoCargas(l), sinEjecucion = vc.sinEjecucion, [vClase, vTitulo, vTexto] = [vc.clase, vc.titulo, vc.texto];
  const tas = l.cargas_doc?.tasacion;
  const tasacionHtml = tas ? `<div class="tarjeta"><h3>La tasación del juzgado</h3>
      <p style="margin:6px 0 0">${tas.entro === false ? '<b style="color:var(--duda)">El perito no entró en la vivienda</b>: la tasó desde fuera (por comparación con otros pisos o por coste), así que el estado de dentro es una incógnita.' : tas.entro ? '<b>El perito entró en la vivienda</b>: su informe describe el interior.' : 'El informe no dice claramente si el perito entró en la vivienda.'}${tas.frase ? ` <span class="nota-peq">«${esc(tas.frase)}»</span>` : ''}</p>
      <div class="lista-def" style="margin-top:8px">${filaBien('Valor de tasación', tas.valor ? eur(tas.valor) : '')}${filaBien('Valor por comparación', tas.comparacion ? eur(tas.comparacion) : '')}${filaBien('Precio por m² que aplica', tas.eur_m2 ? eur(tas.eur_m2) + '/m²' : '')}${filaBien('Pisos con los que compara', tas.testigos?.length ? tas.testigos.join(' · ') + (tas.n_testigos > tas.testigos.length ? ` (${tas.n_testigos} en total)` : '') : tas.n_testigos ? String(tas.n_testigos) : '')}${filaBien('Precios por m² de esos pisos', tas.eur_m2_testigos ? `de ${eur(tas.eur_m2_testigos[0])} a ${eur(tas.eur_m2_testigos[1])}` : '')}</div>
      <p class="nota-peq">Lectura automática ${tas.fuente === 'papel' ? 'del papel que dejaste en la carpeta notas o subiste desde el móvil' : 'del informe del portal'}${tas.ocr ? ', en parte con OCR (lectura de la imagen): puede confundir cifras o nombres de calles' : ''}; compruébalo en el PDF. Los precios de los testigos suelen ser de anuncios (lo que se pide, no lo que se paga), y algunos ya vienen ajustados por el perito.</p></div>` : '';
  const deNota = cd?.fuente === 'nota';
  const nombreNota = `${l.id}${l.n_lotes > 1 ? ' lote ' + l.lote : ''}.pdf`;
  const fechaCorta = iso => iso ? iso.split('-').reverse().join('/') : '';
  const cargasHtml = `<div class="veredicto ${vClase}"><h4>${esc(vTitulo)}</h4>
      <p style="margin:0">${esc(vTexto)}${cd?.graves?.length ? ` Aparece: <b>${esc(cd.graves.join(', ').toLowerCase())}</b>.` : ''}${cd?.avisos?.length ? ` También menciona: ${esc(cd.avisos.join(', ').toLowerCase())} (mira si sigue vigente).` : ''}${cd?.ocr ? ' Ojo: la certificación es un escaneado leído con OCR (lectura automática de la imagen): puede saltarse o confundir algo; compruébalo en el PDF.' : ''}${cd?.parcial ? (cd?.ocr ? ' No se han leído todas sus páginas.' : ' Ojo: parte de la certificación está escaneada y no se ha podido leer.') : ''}${cd?.cert_escaneadas && cd.cert_total > 1 && cd.veredicto !== 'ilegible' ? ` ${cd.cert_escaneadas} de ${cd.cert_total} certificaciones están escaneadas: léelas a mano.` : ''}${cd?.compartida ? ' La certificación parece común a varios lotes: lo que sale puede ser de otra finca.' : ''}${cd?.en_alguna?.length ? ` Alguna certificación de esta subasta menciona: <b>${esc(cd.en_alguna.join(', ').toLowerCase())}</b>.` : ''}</p></div>
    ${cd?.fecha_cert ? (() => { const meses = Math.floor((Date.now() - new Date(cd.fecha_cert)) / (30.44 * 864e5)); return `<p class="nota-peq">${deNota ? 'Tu nota simple es del' : 'Certificación del'} <b>${cd.fecha_cert.split('-').reverse().join('-')}</b> (hace ${meses < 1 ? 'menos de un mes' : meses === 1 ? '1 mes' : meses + ' meses'}).${meses >= 6 ? ` Desde entonces se pueden haber inscrito más cargas: pide una <b>nota simple</b> ${deNota ? 'nueva' : 'actualizada'} (unos 9 € en registradores.org).` : ''}</p>`; })() : ''}
    ${cd?.caducadas ? `<p class="nota-peq"><b>${cd.caducadas === 1 ? 'Una carga puede haber caducado' : cd.caducadas + ' cargas pueden haber caducado'}</b> (marcadas abajo): anotaciones de embargo con más de 4 años sin prórroga a la vista (art. 86 de la Ley Hipotecaria) o notas de afección fiscal de más de 5 años. Si han caducado, en el Registro ya no deberían afectarte, pero la lectura automática puede no ver una prórroga: confírmalo con una nota simple o preguntando en el Registro.</p>` : ''}
    ${l.cargas ? `<p class="nota-peq">El anuncio dice sobre las cargas: «${esc(l.cargas)}»${l.cargas_importe ? ` (${eur(l.cargas_importe)})` : ''}.</p>` : ''}
    ${cd?.hallazgos?.length ? `<div class="tarjeta"><h3>Lo que menciona ${deNota ? 'tu nota simple' : 'la certificación'}</h3><div class="lista-def" style="margin-top:8px">${cd.hallazgos.map(h => `<div><small>${esc(h.nombre)}${h.asiento ? ' · ' + esc(h.asiento.replace('inscripcion', 'inscripción').replace('anotacion', 'anotación')) : ''}</small><span>${[h.importe ? eur(h.importe, h.importe % 1 ? 2 : 0) : '', h.acreedor ? 'a favor de ' + esc(h.acreedor) : '', h.fecha ? 'del ' + fechaCorta(h.fecha) : '', (h.ejecutada && !sinEjecucion && cd.hallazgos.filter(x => x.ejecutada).length === 1 ? 'la que se ejecuta' : ''), h.caducada ? '<b style="color:var(--duda)">puede haber caducado</b>' : ''].filter(Boolean).join(' · ') || '—'}</span></div>`).join('')}</div>
      <p class="nota-peq">Lectura automática de ${esc([...new Set(cd.hallazgos.map(h => h.doc))].join(', '))}. No sabe ordenarlas ni ver si alguna está ya cancelada. Lo que manda ${deNota ? 'la nota simple' : 'es la certificación o una nota simple'}.</p>${cargasExplicadasHtml(cd.hallazgos, sinEjecucion ? 'sin' : l.clase === 'concursal' ? 'concurso' : '')}</div>` : ''}
    ${deNota ? '' : `<details class="desp solo-pantalla"><summary>¿Tienes una nota simple? Que la lea la app</summary><p class="nota-peq">Guarda el PDF en la carpeta <b>notas</b> de la app en tu ordenador con este nombre: <b>${esc(nombreNota)}</b>. En la siguiente actualización (cada mañana) esta ficha usará las cargas de tu nota, que es más reciente que la certificación. En la web sólo sale el tipo de carga, su importe y su fecha, nunca el nombre del titular.</p><button class="boton" data-copiar="${esc(nombreNota)}">Copiar el nombre del archivo</button></details>`}
    ${sinEjecucion ? `<ul class="nota-peq" style="padding-left:18px"><li>Aquí no se ejecuta ninguna deuda: las hipotecas y embargos que tenga la finca siguen después de la compra, salvo que el edicto o las condiciones digan que se cancelan. Réstalos de lo que ofreces.</li><li>La afección fiscal (5 años) es normal y casi nunca cuesta nada.</li></ul>`
      : l.clase === 'concursal' ? `<ul class="nota-peq" style="padding-left:18px"><li>En las ventas de un concurso el juez suele mandar cancelar las cargas (art. 225 del Texto Refundido de la Ley Concursal), pero confírmalo en el plan de liquidación o en las condiciones de la subasta.</li><li>La afección fiscal (5 años) es normal y casi nunca cuesta nada.</li></ul>`
      : `<ul class="nota-peq" style="padding-left:18px"><li>Se cancelan la carga que se ejecuta y todas las posteriores.</li><li>Las anteriores siguen: si hay una hipoteca anterior, la pagas tú además de tu puja.</li><li>La afección fiscal (5 años) es normal y casi nunca cuesta nada.</li></ul>`}`;
  const contacto0 = l.autoridad_contacto || {};
  const telefono = String(contacto0['Teléfono'] || '').replace(/[^\d+]/g, '');
  const navarra = l.ccaa === 'Navarra';
  // el teléfono y el correo de la oficina que lleva la ejecución, de la cabecera del edicto (suelen contestar mejor)
  const ce = cd?.contacto_edicto || null;
  const telBonito = t => String(t).replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
  const asunto = `Consulta sobre la subasta ${l.id}${l.lote ? ' lote ' + l.lote : ''}`;
  const cuerpo = `Buenos días:\n\nEstoy interesado en la subasta ${l.id}${l.lote ? ' (lote ' + l.lote + ')' : ''}, ${l.expediente ? 'expediente ' + l.expediente : 'sin número de expediente a la vista'}. ¿Podrían indicarme si el inmueble está ocupado y por quién, si se puede visitar y si hay deudas conocidas de comunidad o IBI?\n\nGracias.`;
  const plazoPago = regimen.tipo === 'nuevo' ? 20 : regimen.tipo === 'anterior' ? 40 : null;
  // Quién ejecuta: en las administrativas, la propia administración; en las judiciales, el acreedor de la carga que se
  // ejecuta según la certificación (sólo si es una entidad: nunca se publica el nombre de una persona)
  const administrativa = ['tributaria', 'aeat', 'seguridad_social', 'administrativa'].includes(l.clase);
  const conEjecucion = !sinEjecucion && l.clase !== 'concursal';
  const acreedorTxt = administrativa ? (l.autoridad || 'la administración que lleva la subasta') : cd?.acreedor || null;
  const pasoAcreedor = !conEjecucion ? null : administrativa
    ? ['Quién ejecuta', `Cobra <b>${esc(acreedorTxt)}</b>: es la propia administración, así que no hay procurador ni cesión de remate. Lo que necesites saber, pregúntaselo a ella.`, []]
    : ['Quién ejecuta y cómo negociar', `${acreedorTxt ? (cd?.acreedor_fuente === 'instancia' ? `Según ${deNota ? 'tu nota simple' : 'la certificación'}, la ejecución la pide <b>${esc(acreedorTxt)}</b>.` : `Según ${deNota ? 'tu nota simple' : 'la certificación'}, la carga que se ejecuta está a favor de <b>${esc(acreedorTxt)}</b>. Puede que hoy el crédito lo tenga otra entidad (por una fusión o porque lo vendió a un fondo): quién ejecuta exactamente lo sabe el juzgado.`) : 'La lectura automática no ha sabido quién ejecuta: lo dice la certificación (la carga «que se ejecuta» o «a favor del ejecutante») y lo sabe el juzgado.'} Si quieres negociar con el acreedor (comprarle antes de la subasta o, si se la adjudica él, que te ceda el remate, art. 647.3 LEC), pregunta al juzgado qué procurador le representa o busca el departamento de recuperaciones o de venta de inmuebles de la entidad.`,
      [contacto0['Correo electrónico'] && ['Pedir al juzgado el procurador', `mailto:${contacto0['Correo electrónico']}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(`Buenos días:\n\nEn relación con la subasta ${l.id}${l.lote ? ' (lote ' + l.lote + ')' : ''}${l.expediente ? ', expediente ' + l.expediente : ''}, ¿podrían indicarme, si es posible, qué procurador representa a la parte ejecutante, para ponerme en contacto con él?\n\nGracias.`)}`],
        ['Copiar mensaje para el acreedor', 'copiar:' + `Buenos días:\n\nEstoy interesado en el inmueble de la subasta ${l.id}${l.lote ? ' (lote ' + l.lote + ')' : ''}: ${l.titulo}${l.localidad ? ', en ' + l.localidad : ''}${l.expediente ? ' (expediente ' + l.expediente + ')' : ''}, en la que ustedes figuran como parte ejecutante. ¿Estarían dispuestos a negociar su compra antes de la subasta o, si se lo adjudican, la cesión del remate? ¿Con quién puedo hablar?\n\nGracias.`]].filter(Boolean)];
  const comoSeguir = [
    ['Leer las cargas o pedir una nota simple', `${dr.registro ? `Tu registro es el <b>${esc(dr.registro)}</b>${dr.finca ? `, finca ${esc(dr.finca)}` : ''}${l.idufir ? `, IDUFIR ${esc(l.idufir)}` : ''}. ` : ''}Pide la nota simple en la sede electrónica de los Registradores (unos 9 €, llega en horas) con el IDUFIR o con el registro y el número de finca.`,
      [['Pedir nota simple', 'https://sede.registradores.org'], ['Ver las cargas', '#s-cargas']]],
    ['Saber si está ocupada y si se puede visitar', `Quien lleva la subasta es <b>${esc(l.autoridad || '—')}</b>${contacto0['Dirección'] ? ` (${esc(contacto0['Dirección'])})` : ''}. Pregúntales por la posesión, las visitas y las deudas que conozcan; da el número de subasta${l.expediente ? ` y el expediente ${esc(l.expediente)}` : ''}.${ce?.telefonos?.length ? ` El edicto da el teléfono de la oficina que lleva la ejecución${ce.oficina ? ` (${esc(ce.oficina)})` : ''}: suele saber más que el general de subastas.` : ''}`,
      [...(ce?.telefonos || []).filter(t => /^\d{9}$/.test(t) && t !== telefono.replace(/\D/g, '').slice(-9)).map(t => ['Llamar a la oficina ' + telBonito(t), 'tel:' + t]),
        ce?.correo && ce.correo !== contacto0['Correo electrónico'] && ['Escribir a la oficina', `mailto:${ce.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo.replace(/\\n/g, '\n'))}`],
        telefono.replace(/\D/g, '').length >= 6 && ['Llamar ' + contacto0['Teléfono'], 'tel:' + telefono],
        contacto0['Correo electrónico'] && ['Escribir un correo', `mailto:${contacto0['Correo electrónico']}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo.replace(/\\n/g, '\n'))}`],
        contacto0['Dirección'] && ['Cómo llegar', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(contacto0['Dirección'])],
        // art. 669.3 LEC: cualquier interesado puede pedir al juzgado ver el inmueble mientras se puede pujar
        l.clase === 'judicial_apremio' && q.h > 0 && ['Escrito para pedir la visita', 'escrito:visita'],
        /^judicial/.test(l.clase || '') && q.h > 0 && ['Guion para la llamada', 'guion:']].filter(Boolean)],
    ...(pasoAcreedor ? [pasoAcreedor] : []),
    ['Ver el edificio y la zona', 'Ve a verlo por fuera a distintas horas: estado de la fachada, buzón (¿correo acumulado?), luces, vecinos. Pregunta en el portal con educación.',
      [en.street_view && ['Vista de calle', en.street_view], en.google_maps && ['Google Maps', en.google_maps]].filter(Boolean)],
    ['Deudas de la comunidad', 'Responderás de las cuotas de este año y de los tres anteriores (art. 9.1.e de la Ley de Propiedad Horizontal). Busca en el portal el nombre del administrador de fincas (suele estar en el tablón o en el buzón) y pregúntale cuánto se debe; a veces la comunidad está personada en el procedimiento y el juzgado lo sabe. Si por protección de datos no te lo dicen, pregúntalo al juzgado.',
      [['Copiar mensaje para el administrador', 'copiar:' + `Buenos días:\n\nEstoy interesado en ${l.tipo === 'Vivienda' ? 'la vivienda' : 'el inmueble'}${l.direccion ? ' de ' + l.direccion : ''}${l.localidad ? ' (' + l.localidad + ')' : ''}, que sale en subasta judicial (${l.id}${l.lote && l.n_lotes > 1 ? ', lote ' + l.lote : ''}), y entiendo que usted administra la comunidad.\n\n¿Podría indicarme, por favor, si tiene cuotas de comunidad pendientes y de qué importe (de este año y de los tres anteriores), si hay derramas aprobadas o previstas y cuál es la cuota mensual actual? Si la comunidad está personada en el procedimiento, también me sería útil saberlo.\n\nMuchas gracias.`]]],
    navarra ? ['Contribución territorial pendiente', `En Navarra el IBI se llama contribución territorial, y el inmueble responde de los recibos pendientes que no hayan prescrito. Pide en el Ayuntamiento de ${esc(l.localidad || 'la localidad')} (recaudación) si hay recibos sin pagar.`,
      [['Buscar la recaudación del ayuntamiento', 'https://www.google.com/search?q=' + encodeURIComponent(`Ayuntamiento de ${l.localidad || ''} recaudación contribución territorial`)],
        ['Copiar mensaje para el ayuntamiento', 'copiar:' + `Buenos días:\n\nEstoy interesado en ${l.tipo === 'Vivienda' ? 'la vivienda' : 'el inmueble'}${l.direccion ? ' de ' + l.direccion : ''}, en ${l.localidad || '[LOCALIDAD]'}, que sale en subasta judicial (${l.id})${l.rc?.texto ? `, con referencia catastral ${l.rc.texto}` : ''}.\n\n¿Podrían indicarme si tiene recibos de contribución territorial pendientes de pago y de qué importe, o qué necesito para pedir esa información?\n\nMuchas gracias.`]]]
    : ['Recibos del IBI pendientes', `El inmueble responde de hasta cuatro años de IBI. Pide en el Ayuntamiento de ${esc(l.localidad || 'la localidad')} (oficina de recaudación) si hay recibos pendientes de esa referencia catastral.`,
      [['Buscar la recaudación del ayuntamiento', 'https://www.google.com/search?q=' + encodeURIComponent(`Ayuntamiento de ${l.localidad || ''} recaudación IBI sede electrónica`)],
        ['Copiar mensaje para el ayuntamiento', 'copiar:' + `Buenos días:\n\nEstoy interesado en ${l.tipo === 'Vivienda' ? 'la vivienda' : 'el inmueble'}${l.direccion ? ' de ' + l.direccion : ''}, en ${l.localidad || '[LOCALIDAD]'}, que sale en subasta judicial (${l.id})${l.rc?.texto ? `, con referencia catastral ${l.rc.texto}` : ''}.\n\n¿Podrían indicarme si tiene recibos de IBI pendientes de pago y de qué importe, o qué necesito para pedir esa información?\n\nMuchas gracias.`]]],
    ['Tener el dinero preparado', `Depósito: <b>${eur(l.deposito)}</b>, se consigna desde el propio portal con una cuenta de un banco colaborador. Si ganas, el resto se ingresa en la cuenta de consignaciones${l.cuenta ? ` <b>${esc(l.cuenta)}</b>` : ''}${plazoPago ? ` en ${plazoPago} días hábiles` : ' en el plazo que te digan'}. Una hipoteca para una subasta es difícil en ese plazo: ten el dinero o un préstamo aprobado antes de pujar.`, []],
    ['Darte de alta en el Portal de Subastas', 'Necesitas Cl@ve, certificado digital o DNI electrónico. Con eso entras en el portal, aceptas las condiciones y ya puedes consignar y pujar.',
      [['Portal de Subastas', 'https://subastas.boe.es'], ['Registrarse en Cl@ve', 'https://clave.gob.es'], ['Certificado digital (FNMT)', 'https://www.sede.fnmt.gob.es']]],
  ];
  const checks = ['Leer la certificación de cargas o pedir una nota simple', 'Preguntar al juzgado si está ocupada', 'Ver el edificio y la zona por fuera', 'Preguntar a la comunidad por cuotas pendientes', 'Pedir al ayuntamiento el certificado de IBI', 'Tener el dinero del depósito y del resto preparado', 'Darme de alta en el portal con Cl@ve o certificado'];
  if (navarra) checks[4] = 'Pedir al ayuntamiento si hay contribución territorial pendiente';  // mismo sitio: los marcados no se mueven
  const hechos = S.checks[l.uid] || [];

  f.setAttribute('aria-label', 'Ficha: ' + l.titulo);
  f.innerHTML = `<div class="f-cab"><a class="icono" href="#${vistaActual}" id="f-volver" aria-label="Volver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 5-7 7 7 7"/></svg></a>
    <span class="t">${esc(l.titulo)}</span>
    <button class="icono fav ${S.favs.includes(l.uid) ? 'on' : ''}" data-fav="${esc(l.uid)}" aria-label="Guardar">${corazon}</button>
    <button class="icono" id="f-copiar" aria-label="Copiar resumen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg></button></div>
  <div class="f-cuerpo">
    <div class="etqs" style="margin-top:6px"><span class="etq">${esc(l.tipo)}</span><span class="etq">${esc((l.tipo_subasta || '').toLowerCase().replace(/^./, s => s.toUpperCase()))}</span>${l.n_lotes > 1 ? `<span class="etq">Lote ${l.lote} de ${l.n_lotes}</span>` : ''}<span class="cuenta-atras">${q.txt}</span></div>
    <h1 class="f-titulo">${esc(l.titulo)}</h1>
    <div class="lugar">${esc([l.direccion, l.localidad, l.provincia].filter(Boolean).join(' · '))}</div>
    <div class="lugar" style="margin-bottom:14px">${q.h <= 0 ? 'Cerró' : 'Cierra'} el ${fecha(l.fin)}${l.prorrogada === true ? ' · <b style="color:var(--duda)">cierre retrasado por pujas</b>' : ''}</div>
    <a class="boton prim ancho" href="${esc(l.url)}" target="_blank" rel="noopener">Ir a la subasta en el BOE</a>
    <div id="f-vivo" data-uid="${esc(l.uid)}">${vivoFichaHtml(l)}</div>
    ${resumenFicha(l, regimen, vClase, vTitulo)}
    ${principalHtml(l)}
    <div class="semaforo"><button class="favor" data-ir="s-riesgos"><b>${c.favor}</b><small>a favor</small></button><button class="preocupa" data-ir="s-riesgos"><b>${c.preocupa}</b><small>preocupa</small></button><button class="comprobar" data-ir="s-riesgos"><b>${c.comprobar}</b><small>por comprobar</small></button></div>
    ${grupos}
    <div class="tarjeta motivo"><h3>Por qué se subasta: ${esc(motivo.titulo)}</h3><p style="margin:6px 0 0">${esc(motivo.porque)}</p>
      <h4 style="margin:12px 0 4px">Cómo jugarla</h4><ul class="nota-peq" style="padding-left:18px;margin:0">${motivo.estrategia.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    ${/vivienda|garaje|trastero|local/i.test(l.tipo || '') || l.vh != null || l.posesion ? ocupacionHtml(l) : ''}
    ${historiaHtml(l)}
    ${inundaHtml(l)}${ceeHtml(l)}${cercaHtml(l)}
    <label class="campo" style="margin-top:14px">Tus notas<textarea id="f-nota" rows="3" placeholder="Lo que has averiguado, llamadas, dudas…">${esc(S.notas[l.uid] || '')}</textarea></label>
    ${seguimientoHtml(l)}

    <nav class="secciones" id="f-nav">${[['s-inmueble', 'El inmueble'], ['s-riesgos', 'Riesgos'], ['s-cargas', 'Cargas'], ['s-cifras', 'Cifras'], ['s-zona', 'Mercado de la zona'], ['s-pujar', 'Hasta dónde pujar'], ['s-proc', 'Documentos'], ['s-paso', 'Antes de pujar'], ['s-visita', 'Tu visita'], ['s-seguir', 'Cómo seguir']].map(([id, t], i) => `<a href="#${slug(l.uid)}" data-ir="${id}">${t}</a>`).join('')}</nav>

    <section class="f-sec" id="s-inmueble"><h2>El inmueble</h2>
      ${l.lat && window.L ? '<div class="mini-mapa" id="mini-mapa"></div>' : ''}
      ${cat?.url_fachada ? `<img src="${esc(cat.url_fachada)}" alt="Fachada según el Catastro" style="width:100%;border-radius:16px;margin-bottom:10px;display:block" id="f-fachada">` : ''}
      <div class="enlaces">${enlaces.map(([t, u]) => `<a class="boton" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div>
      <p class="nota-peq">Ubicación: ${ubicacion(l, 'sin situar')}.</p>
      ${bien}
      <div class="tarjeta"><h3>Descripción del anuncio</h3><p style="margin:6px 0 0">${esc(l.descripcion || l.resumen || '—')}</p>${l.info_adicional ? `<p class="nota-peq">${esc(l.info_adicional)}</p>` : ''}</div>
      ${tresD}
      ${edificio}
      ${cat && cat.sfc != null ? `<div class="tarjeta"><h3>Según el Catastro</h3>${cat.compartida ? '<p class="nota-peq" style="color:var(--duda);margin:6px 0 0">Ojo: otro lote de esta subasta, que es otra finca, tiene la misma referencia catastral. Estos datos pueden ser de otro piso; los m² de la ficha salen del anuncio.</p>' : ''}<div class="datos" style="margin-top:10px">
        <div><small>Superficie privativa</small><b>${privativa ? num(privativa) + ' m²' : '—'}</b></div><div><small>Construida total</small><b>${cat.sfc ? num(cat.sfc) + ' m²' : '—'}</b></div>
        <div><small>Año</small><b>${cat.ant || '—'}</b></div><div><small>Uso</small><b>${esc(cat.uso || '—')}</b></div>
        <div><small>Valor de subasta por m²</small><b>${privativa && l.valor && !cat.compartida ? eur(l.valor / privativa) : '—'}</b></div><div><small>Suelo de la parcela</small><b>${cat.sup_suelo ? num(cat.sup_suelo) + ' m²' : '—'}</b></div></div>
        ${(cat.lcons || []).length ? `<p class="nota-peq" style="margin-top:12px">${cat.lcons.map(x => `${esc(x.uso)} · ${x.m2} m²${x.planta ? ` · Pl. ${esc(x.planta)}` : ''}${x.puerta ? ` · Pta. ${esc(x.puerta)}` : ''}`).join('<br>')}</p>` : ''}
        <p class="nota-peq">Fuente: Dirección General del Catastro. ${esc(cat.ldt || '')}</p></div>` : ''}
      ${ob ? `<div class="tarjeta"><h3>El edificio</h3><div class="datos" style="margin-top:10px">
        <div><small>${ob.ant_fin && ob.ant_fin !== ob.ant ? 'Años de construcción' : 'Año de construcción'}</small><b>${esc(obAnio)}</b></div><div><small>Antigüedad</small><b>${obEdad > 0 ? obEdad + ' años' : 'Nuevo'}</b>${obEdadFin != null ? ` <small>${obEdadFin > 0 ? obEdadFin + ' años desde ' + ob.ant_fin : 'obras en ' + ob.ant_fin}</small>` : ''}</div>
        <div><small>Plantas sobre rasante</small><b>${ob.plantas || '—'}</b></div><div><small>Viviendas</small><b>${ob.viviendas || '—'}</b></div></div>
        <p class="nota-peq">Es el edificio que hay ${ob.forma === 'parcela' ? 'en esa parcela' : 'en esa dirección'} según ${esc(obFuente)}, no un dato del anuncio.${ob.cuerpos > 1 ? ` La parcela tiene ${ob.cuerpos} edificios: los años van del más antiguo al más nuevo${ob.plantas ? ' y las plantas son las del más alto' : ''}${ob.viviendas ? '; las viviendas, la suma' : ''}.` : ob.ant_fin && ob.ant_fin !== ob.ant ? ' Da dos años: puede haber varios cuerpos o una reforma importante.' : ''}${(ob.cuerpos > 1 ? obEdad : (obEdadFin ?? obEdad)) >= 50 ? (ob.cuerpos > 1 ? ' Alguno de los edificios pasa de 50 años: mira' : ' Con esa edad, mira') + ' el estado del portal, la fachada, el tejado y si hay ascensor o derramas previstas.' : ''}</p></div>` : ''}
      ${l.rc?.tipo === 'foral' ? `<div class="tarjeta"><h3>Catastro foral</h3><p class="nota-peq">${esc(l.rc.nota)}${ob ? ' El año del edificio sí se ha podido mirar (arriba); la superficie del piso, en su sede.' : ''} Referencia del anuncio: ${esc(l.rc.texto)}.</p></div>` : ''}
    </section>

    <section class="f-sec" id="s-riesgos"><h2>Lo que dice el anuncio, punto por punto</h2>${detalle}
      <details class="desp" style="margin-top:14px"><summary>Los campos del anuncio</summary><div class="lista-def" style="margin-top:10px">${campos.map(([k, v]) => `<div><small>${esc(k)}</small><span>${esc(v)}</span></div>`).join('')}</div></details>
    </section>

    <section class="f-sec" id="s-cargas"><h2>Cargas</h2>${cargasHtml}</section>

    <section class="f-sec" id="s-cifras"><h2>Las cifras de la subasta</h2>
      <div class="tarjeta"><div class="datos">
        <div><small>Valor de subasta</small><b>${eur(l.valor)}</b></div><div><small>Tasación</small><b>${eur(l.tasacion)}</b></div>
        <div><small>Puja mínima</small><b>${eur(l.puja_minima)}</b></div><div><small>Depósito</small><b>${eur(l.deposito)}</b>${l.deposito_pct ? ` <small>${num(l.deposito_pct, 0)} % del valor</small>` : ''}</div>
        <div><small>${l.n_lotes > 1 && !l.deuda_lote ? 'Deuda reclamada (todo el procedimiento, no sólo este lote)' : 'Deuda reclamada'}</small><b>${eur(l.deuda_lote ?? l.deuda)}</b></div><div><small>Tramos entre pujas</small><b>${eur(l.tramos, 2)}</b></div></div>
        <p class="nota-peq" style="margin-top:12px">${esc(l.advertencia || '')}</p>
        ${pujasHtml(l)}
        ${historial ? `<h3 style="font-size:16px;margin-top:12px">Historial</h3><div class="lista-def" style="margin-top:6px">${historial}</div>` : ''}</div>
      <div class="tarjeta lista-def">
        <div><small>Tipo de subasta</small><span>${esc(l.tipo_subasta)}</span></div>
        <div><small>Autoridad</small><span>${esc(l.autoridad)}${contacto['Teléfono'] ? ` · Tel. ${esc(contacto['Teléfono'])}` : ''}${contacto['Correo electrónico'] ? ` · ${esc(contacto['Correo electrónico'])}` : ''}</span></div>
        <div><small>Expediente</small><span>${esc(l.expediente || '—')}</span></div><div><small>Cuenta del expediente</small><span>${esc(l.cuenta || '—')}</span></div>
        <div><small>Abre</small><span>${fecha(l.inicio)}</span></div><div><small>Cierra</small><span>${fecha(l.fin)}</span></div>
        <div><small>Identificador del BOE</small><span>${esc(l.id)}</span></div><div><small>Referencia catastral</small><span>${esc(l.rc?.texto || '—')}</span></div>
        <div><small>IDUFIR</small><span>${esc(l.idufir || 'El anuncio no trae este campo')}</span></div>
        <div><small>Anuncio en el BOE</small><span>${l.url_anuncio ? `<a href="${esc(l.url_anuncio)}" target="_blank" rel="noopener">${esc(l.anuncio_boe)}</a>` : '—'}</span></div></div>
    </section>

    <section class="f-sec" id="s-zona"><h2>Mercado de la zona</h2>
      ${tasacionHtml}
      <div class="tarjeta"><h3>Lo que valdría en el mercado</h3><div id="z-valor"><p class="nota-peq">Cargando precios de referencia…</p></div>
        <label class="campo" style="margin-top:10px">Precio de mercado por m² que tú consideras<input type="text" id="z-m2" inputmode="decimal" autocomplete="off" value="${enCampo(calc.m2mercado)}" placeholder="${(l.cargas_doc?.graves || []).includes('Vivienda protegida') ? 'Pon el precio máximo legal' : 'Vacío: el estimado'}"></label>
        <p class="nota-peq">Compruébalo con compraventas reales y con lo que se anuncia: <a href="https://www.penotariado.com/inmobiliario/buscador-precio-vivienda" target="_blank" rel="noopener">precios de los notarios</a> (por código postal), <a href="https://www.idealista.com/buscar/venta-viviendas/${encodeURIComponent(l.cp || l.localidad || '')}/" target="_blank" rel="noopener">Idealista</a>, <a href="https://www.google.com/search?q=${encodeURIComponent(`${l.tipo === 'Vivienda' ? 'pisos' : (l.tipo || 'inmuebles').toLowerCase()} en venta ${l.localidad || ''} ${l.cp || ''} fotocasa`)}" target="_blank" rel="noopener">Fotocasa</a>.</p></div>
      <div class="tarjeta"><h3>Subastas cerca</h3><div id="z-comp"><p class="nota-peq">Cargando…</p></div></div>
      <div class="tarjeta" id="t-hipoteca"><h3>Financiación</h3>
        <p class="nota-peq" style="margin-top:4px">Si vas a pedir un préstamo, las dos cuentas de abajo te dicen también lo que ganas sobre el dinero que pones tú. Déjalo en 0 para comprar sin préstamo.</p>
        <div class="costes" style="margin-top:8px">
          <div class="l"><span>Préstamo (% de la puja)</span><input type="text" id="h-pct" inputmode="decimal" autocomplete="off" value="${enCampo(calc.hipPct)}" placeholder="${S.fin.pct > 0 ? `${num(S.fin.pct)} (tu hipoteca de la lista)` : '0: sin préstamo'}"></div>
          <div class="l"><span>Interés anual (%)</span><input type="text" id="h-int" inputmode="decimal" autocomplete="off" value="${enCampo(calc.hipInt)}" placeholder="${num(S.fin.int, S.fin.int % 1 ? 2 : 0)}"></div>
          <div class="l"><span>Años</span><input type="text" id="h-anios" inputmode="decimal" autocomplete="off" value="${enCampo(calc.hipAnios)}" placeholder="${num(S.fin.anios)}"></div>
          <div class="l"><span>Gastos del préstamo (tasación, comisión de apertura…)</span><input type="text" id="h-gastos" inputmode="decimal" autocomplete="off" value="${enCampo(calc.hipGastos)}" placeholder="600"></div></div>
        <div id="h-res" style="margin-top:8px"></div>
        <ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">
          <li>El banco presta sobre el menor entre el precio y su tasación, y no financia el ITP ni los gastos. Para una vivienda que no es la tuya habitual suele prestar menos del 80 %.</li>
          <li>${/^judicial/.test(l.clase || '') ? 'En una subasta del juzgado' : 'En una subasta'} el resto se paga en pocos días o semanas: una hipoteca normal casi nunca llega a tiempo. Llévala aprobada antes de pujar, o paga con tu dinero (o un préstamo con garantía de otra vivienda) y pide la hipoteca después.</li></ul></div>
      <div class="tarjeta"><h3>Estrategia de compra y rentabilidad</h3>
        <div class="costes" style="margin-top:8px">
          <div class="l"><span>Precio de venta</span><input type="text" id="z-venta" inputmode="decimal" autocomplete="off" value="${enCampo(calc.venta)}" placeholder="estimado"></div>
          <div class="l"><span>Meses hasta vender</span><input type="text" id="z-meses" inputmode="decimal" autocomplete="off" value="${enCampo(calc.meses)}" placeholder="${/ocupad/i.test(l.posesion || '') ? 12 : 6}"></div>
          <div class="l"><span>Gastos al mes mientras (comunidad, IBI, luz)</span><input type="text" id="z-mes" inputmode="decimal" autocomplete="off" value="${enCampo(calc.gmes)}" placeholder="${Math.round((sup || 80) * 1.5)}"></div>
          <div class="l"><span>Comisión de venta (%)</span><input type="text" id="z-com" inputmode="decimal" autocomplete="off" value="${enCampo(calc.comision)}" placeholder="3,63"></div>
          <div class="l"><span>Plusvalía municipal y otros gastos de venta</span><input type="text" id="z-plus" inputmode="decimal" autocomplete="off" value="${enCampo(calc.plusvalia)}" placeholder="0"></div>
          <div class="l"><span>Rentabilidad que buscas (%)</span><input type="text" id="z-obj" inputmode="decimal" autocomplete="off" value="${enCampo(calc.objetivo)}" placeholder="20"></div>
          <div class="l"><span>Haces la declaración en</span><select id="z-terr" aria-label="Dónde haces la declaración de la renta">${Object.entries(ESCALAS_AHORRO).map(([k, e]) => `<option value="${k}" ${S.irpf === k ? 'selected' : ''}>${e.nombre[0].toUpperCase() + e.nombre.slice(1)}</option>`).join('')}</select></div>
          <div class="l"><span>Impuesto sobre la ganancia (%)</span><input type="text" id="z-imp" inputmode="decimal" autocomplete="off" value="${enCampo(calc.impuesto)}" placeholder="por la escala"></div>
        </div>
        <div id="z-res" style="margin-top:10px"></div></div>
      <div class="tarjeta" id="t-alquiler"><h3>Estrategia de alquiler</h3><div id="a-ref"><p class="nota-peq">Cargando alquileres de referencia…</p></div>
        <div class="costes" style="margin-top:8px">
          <div class="l"><span>Alquiler al mes</span><input type="text" id="a-renta" inputmode="decimal" autocomplete="off" value="${enCampo(calc.alquiler)}" placeholder="estimado"></div>
          <div class="l"><span>Gastos del propietario al año (comunidad, IBI, seguro, reparaciones)</span><input type="text" id="a-gastos" inputmode="decimal" autocomplete="off" value="${enCampo(calc.gastosAlq)}" placeholder="15 % del alquiler"></div>
          <div class="l"><span>Meses vacía al año</span><input type="text" id="a-vacio" inputmode="decimal" autocomplete="off" value="${enCampo(calc.vacio)}" placeholder="1"></div>
          <div class="l"><span>Rentabilidad neta que buscas (%)</span><input type="text" id="a-obj" inputmode="decimal" autocomplete="off" value="${enCampo(calc.objAlq)}" placeholder="5"></div>
        </div>
        <div id="a-res" style="margin-top:10px"></div></div>
    </section>

    <section class="f-sec" id="s-pujar"><h2>Hasta dónde pujar</h2>
      <div class="tarjeta"><h3>Cómo acabaron subastas parecidas</h3><div id="f-parecidas"><p class="nota-peq">Cargando…</p></div></div>
      <div class="tarjeta"><div class="fila"><span class="sp nota-peq">Tu puja</span><span class="puja-grande" id="p-eur"></span></div>
        <div class="nota-peq" id="p-pct"></div>
        <div class="deslizador"><input type="range" id="p-rango" min="0" max="${Math.round((l.valor || 100000) * 1.2)}" step="${Math.max(100, Math.round((l.valor || 100000) / 500 / 100) * 100)}" value="${pujaIni}" aria-label="Tu puja"></div>
        <div class="chips">${S.pujaVista?.[l.uid]?.e > 0 ? `<button class="chip" data-pv-chip data-puja="${Math.round(S.pujaVista[l.uid].e)}">La más alta que viste · ${kEur(S.pujaVista[l.uid].e)}</button>` : ''}${(l.marcas || []).map(m => `<button class="chip" data-puja="${m.euros}">${esc(m.etiqueta || m.pct + ' %')} · ${kEur(m.euros)}</button>`).join('')}</div>
        <label class="campo" style="margin-top:12px">O escribe la cantidad<input type="text" id="p-num" inputmode="numeric" autocomplete="off" value="${enCampo(pujaIni)}"></label></div>
      <div class="veredicto" id="p-ver"></div>
      ${techoAcreedor(l)}
      ${l.clase === 'judicial_apremio' && l.valor ? '<div class="tarjeta"><h3>Simulador: 50, 60 o 70 %</h3><p class="nota-peq" style="margin:6px 0 0">Lo mismo con tres pujas: si se aprueba, cuándo lo sabrías, lo que te cuesta y lo que ganarías.</p><div id="sim"><p class="nota-peq">Calculando…</p></div></div>' : ''}
      ${l.deposito || /^judicial/.test(l.clase || '') ? '<div class="tarjeta"><h3>Cuándo pagas qué</h3><div id="pagos"><p class="nota-peq">Calculando…</p></div></div>' : ''}
      <div class="tarjeta"><h3>Lo que cuesta de verdad</h3><div class="costes" style="margin-top:10px">
        <div class="l"><span>Puja</span><b id="c-puja"></b></div>
        <div class="l"><span>ITP <input type="text" id="c-tipo" inputmode="decimal" autocomplete="off" value="${calc.tipo == null ? '' : String(calc.tipo).replace('.', ',')}" placeholder="${tipoAuto}" aria-label="Tipo de ITP en %; vacío, el de la comunidad"> %</span><b id="c-itp"></b></div>
        <p class="nota-peq" style="margin:0">${esc(l.ccaa || '')}: ${esc((l.itp.nota || 'tipo general').replace(/\.\s*$/, ''))}. Si dejas el tipo vacío se usa el de la comunidad, con sus tramos. Escribe otro si te toca un tipo reducido (jóvenes, familia numerosa…). En territorio común Hacienda puede tomar el valor de referencia del Catastro si es mayor que tu puja.</p>
        ${FORAL.includes(l.ccaa) ? '' : `<div class="l"><span>Valor de referencia del Catastro (si lo sabes)</span><input type="text" id="c-vref" value="${enCampo(calc.vref)}" placeholder="—" inputmode="decimal" autocomplete="off"></div>
        <p class="nota-peq" style="margin:0" id="c-vref-nota">Si es mayor que tu puja, Hacienda calcula el ITP sobre él (art. 10 de la Ley del ITP). Lo ves en la Sede Electrónica del Catastro con la referencia catastral${l.rc?.parcela14 ? ` (${esc(l.rc.parcela14)}…)` : ''}.</p>`}
        <div class="l"><span>Notaría, registro y gestoría</span><input type="text" id="c-notaria" value="${enCampo(calc.notaria)}" placeholder="" inputmode="decimal" autocomplete="off" aria-label="Notaría, registro y gestoría; vacío, la estimación"></div>
        <p class="nota-peq" style="margin:0">Vacío, se estima (<b id="c-reg"></b>): inscripción del decreto de adjudicación, cancelación de cargas y gestoría. En una subasta judicial no hay escritura de notario.</p>
        <div class="l"><span>Cargas que sobreviven</span><input type="text" id="c-cargas" value="${enCampo(calc.cargas ?? l.cargas_importe ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        <div class="l"><span>Deudas de comunidad</span><input type="text" id="c-deudas" value="${enCampo(calc.deudas ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        ${l.cargas_doc?.ejecuta_comunidad ? '<p class="nota-peq" style="margin:0">Aquí ejecuta la comunidad de propietarios: lo que reclama se cobra de tu puja. Pero las cuotas que no entren en lo reclamado (las de este año y los tres anteriores) te las puede pedir a ti como nuevo dueño: pregunta al administrador cuánto se debe hoy.</p>' : ''}
        <div class="l"><span>${navarra ? 'Contribución territorial pendiente' : 'IBI pendiente'}</span><input type="text" id="c-ibi" value="${enCampo(calc.ibi ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        <div class="l"><span>Abogado, procurador y desalojo</span><input type="text" id="c-abogado" value="${enCampo(calc.abogado ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        ${ocupada(l) ? '<p class="nota-peq" style="margin:0;color:var(--mal)">Tiene ocupantes: pedir la posesión al juzgado suele llevar abogado y procurador (a menudo 1.500–4.000 €) y meses.</p>' : ''}
        <div class="l"><span>Reforma</span><input type="text" id="c-reforma" value="${enCampo(calc.reforma ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        <div class="fila" style="flex-wrap:wrap;gap:6px;margin:2px 0 4px"><select id="c-ref-nivel" aria-label="Calcular la reforma" style="flex:1 1 200px">${REFORMA.map(([k, t, e]) => `<option value="${k}" ${calc.refNivel === k ? 'selected' : ''}>${esc(t)}${e ? ` · ≈${num(e)} €/m²` : ''}</option>`).join('')}</select>
          <label class="campo" style="margin:0;flex:0 1 110px">m²<input type="text" id="c-ref-m2" inputmode="decimal" value="${enCampo(calc.refM2 ?? (metros(l) || ''))}" autocomplete="off"></label>
          <label class="campo" style="margin:0;flex:0 1 110px">€/m²<input type="text" id="c-ref-eur" inputmode="decimal" value="${enCampo(calc.refEur ?? '')}" placeholder="del nivel" autocomplete="off"></label></div>
        <p class="nota-peq" style="margin:0"><span id="c-ref-cuenta">Elige un nivel (o escribe tu €/m²) y se pone en «Reforma»: m² por €/m².</span> Son precios orientativos de 2026 en España: en Madrid, Barcelona o en un piso muy viejo, más; la cocina sola suele costar 4.000–12.000 € y un baño 2.500–8.000 €. Pide presupuesto${l.cargas_doc?.tasacion?.entro === false ? '; el perito no entró, así que no se sabe cómo está por dentro' : ''}.</p>
        <div class="l"><span>Otros (cerrajero, limpieza, altas de luz y agua)</span><input type="text" id="c-otros" value="${enCampo(calc.otros ?? 0)}" inputmode="decimal" autocomplete="off"></div>
        <div class="l total"><span>Total</span><b id="c-total"></b></div></div>
        <p class="nota-peq">Las cargas que sobreviven están en la certificación de cargas (mira «Cargas»); el anuncio no las cuantifica. Comunidad: respondes de este año y los tres anteriores; IBI: de los recibos no prescritos. Pide los importes al administrador y al ayuntamiento.</p>
        <p class="nota-peq" id="c-margen"></p></div>
      <div class="tarjeta"><h3>Calendario de pagos</h3><ol class="pasos" id="c-pasos" style="margin-top:10px"></ol></div>
      <div class="tarjeta"><h3>Lo que no sale en ningún número y se paga igual</h3><ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">
        <li>Comunidad de propietarios: respondes de las cuotas del año en curso y de los tres anteriores (art. 9.1.e de la Ley de Propiedad Horizontal).</li>
        <li>${navarra ? 'Contribución territorial (el IBI de Navarra): el inmueble responde de los recibos pendientes no prescritos.' : 'IBI: el inmueble responde de los recibos no prescritos, hasta cuatro años (art. 64 de la Ley de Haciendas Locales).'}</li>
        <li>Si hay ocupantes: el lanzamiento lleva meses y puede necesitar abogado y procurador.</li>
        <li>Suministros dados de baja, cambio de cerradura y limpieza.</li></ul></div>
    </section>

    <section class="f-sec" id="s-proc"><h2>Procedimiento y documentos</h2>
      <div class="tarjeta regimen ${regimen.tipo}"><h3>${esc(regimen.titulo)}</h3><p class="nota-peq" style="margin:6px 0 0">${esc(regimen.texto)}</p></div>
      ${docs || '<p class="nota-peq">El portal no publica documentos de este lote (o hay que entrar con Cl@ve para verlos).</p>'}
      ${l.docs_con_usuario ? `<div class="tarjeta" style="margin-top:12px"><h3>Hay más documentos con usuario</h3><p class="nota-peq" style="margin:6px 0 0">El portal avisa de que tiene información complementaria que sólo enseña a quien entra con su usuario (a menudo la certificación de cargas o la nota simple). La app no puede leerla.</p><div class="enlaces"><a class="boton" href="${esc(urlConUsuario(l))}" target="_blank" rel="noopener">Ver con mi usuario</a></div></div>` : ''}
      ${docs ? '<p class="nota-peq">«Ver» abre el documento en el visor de Google (sirve en el móvil); «Descargar» lo baja del Portal de Subastas.</p>' : ''}
      ${papelHtml(l)}
      <div class="enlaces"><a class="boton" href="${esc(l.url)}" target="_blank" rel="noopener">Ficha en el portal</a><a class="boton" href="${esc(l.url_bienes)}" target="_blank" rel="noopener">Pestaña de bienes</a></div>
      <div class="tarjeta" style="margin-top:12px"><h3>Cómo se puja</h3><ol class="nota-peq" style="padding-left:18px;margin:8px 0 0">
        <li>Date de alta en el Portal de Subastas con Cl@ve, certificado o DNI electrónico.</li>
        <li>Consigna el depósito (${eur(l.deposito)}) desde el propio portal.</li>
        <li>Puja tu máximo. ${l.pujas_publicas ? (l.prorroga_posible ? 'Ves la puja más alta y, si alguien puja en la última hora, el cierre se retrasa (como mucho 24 horas).' : 'Ves la puja más alta, pero la subasta cierra a su hora.') : 'Las pujas son secretas y la subasta cierra a su hora: decide tu máximo y no lo muevas.'}</li>
        <li>Puedes reservar tu postura para quedar de reserva si el ganador no paga.</li></ol></div>
    </section>

    <section class="f-sec" id="s-paso"><h2>Antes de pujar</h2>
      <div class="tarjeta">${checks.map((t, i) => `<label class="check"><input type="checkbox" data-check="${i}" ${hechos.includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
      <p class="nota-peq">${esc(D.aviso)}</p>
    </section>

    ${visitaHtml(l)}

    <section class="f-sec" id="s-seguir"><h2>Cómo seguir adelante</h2>
      ${comoSeguir.map(([t, txt, bs], i) => `<div class="tarjeta"><h3>${i + 1}. ${esc(t)}</h3><p class="nota-peq" style="margin:6px 0 0">${txt}</p>${bs.length ? `<div class="enlaces" style="margin-top:8px">${bs.map(([n, u]) => u.startsWith('#') ? `<a class="boton" href="#" data-ir="${esc(u.slice(1))}">${esc(n)}</a>` : u.startsWith('copiar:') ? `<button class="boton" data-copiar="${esc(u.slice(7))}" data-ok="Mensaje copiado">${esc(n)}</button>` : u.startsWith('escrito:') ? `<button class="boton" data-escrito="${esc(u.slice(8))}" data-uid="${esc(l.uid)}">${esc(n)}</button>` : u === 'guion:' ? `<button class="boton" id="f-guion">${esc(n)}</button>` : `<a class="boton" href="${esc(u)}" ${/^(tel|mailto):/.test(u) ? '' : 'target="_blank" rel="noopener"'}>${esc(n)}</a>`).join('')}</div>` : ''}</div>`).join('')}
      <p class="nota-peq">Esto no es asesoramiento jurídico: ante una duda seria (cargas, ocupantes, plazos), consulta con un abogado antes de pujar.</p>
    </section>
  </div>`;
  f.classList.add('on'); f.scrollTop = 0;
  document.body.style.overflow = 'hidden';

  // interacción
  const st = () => (S.calc[l.uid] ||= {});
  let zona = () => {}, alquiler = () => {};
  // el tipo de ITP escrito a mano (null: el de la comunidad); si no lo pasa quien llama, se lee del campo
  const tipoActual = () => { const t = ($('#c-tipo')?.value || '').trim(); return t === '' || isNaN(aNum(t)) ? null : aNum(t); };
  const costeCompra = (puja, tipo = tipoActual()) => {
    const vref = $('#c-vref') ? aNum($('#c-vref').value) || 0 : 0;
    const base = Math.max(puja, vref), itp = cuotaItp(base, l, tipo);
    const notaria = aNum($('#c-notaria').value), reg = isNaN(notaria) || $('#c-notaria').value.trim() === '' ? gastosRegistro(puja) : notaria;
    const extra = ['c-cargas', 'c-deudas', 'c-ibi', 'c-abogado', 'c-reforma', 'c-otros'].reduce((s2, id) => s2 + (aNum($('#' + id).value) || 0), 0);
    return { itp, reg, extra, base, total: puja + itp + reg + extra };
  };
  // Cuándo pagas qué, con la puja de la calculadora: el depósito antes del cierre, el resto si ganas, y los impuestos y
  // gastos después
  const pintarPagos = () => {
    const caja = $('#pagos'); if (!caja) return;
    const puja = st().puja ?? pujaIni;
    if (!(puja > 0)) { caja.innerHTML = '<p class="nota-peq">Pon una puja en la calculadora.</p>'; return; }
    const c = costeCompra(puja), reg = regimenLO(l).tipo, dep = diaDeposito(l.fin), judicial = l.clase === 'judicial_apremio';
    const resto = Math.max(0, puja - (l.deposito || 0));
    // el documento tras el que se paga el ITP depende de quién subasta
    const titulo = l.clase === 'notarial' ? 'tras la escritura' : /^judicial/.test(l.clase || '') ? 'tras el decreto de adjudicación'
      : ['aeat', 'tributaria', 'seguridad_social'].includes(l.clase) ? 'tras la certificación del acta de adjudicación' : 'tras la adjudicación';
    const fila = (cuando, que, importe) => `<div class="l" style="grid-template-columns:minmax(0,1.3fr) auto"><span><b>${que}</b><br><small class="nota-peq">${cuando}</small></span><b>${importe}</b></div>`;
    caja.innerHTML = `<div class="costes">
      ${l.deposito ? fila(dep ? `como tarde el ${DIAS[dep.getDay()]} ${dep.getDate()}/${dep.getMonth() + 1} (cierra el ${esc(fecha(l.fin))}); si no ganas, te lo devuelven` : 'antes de pujar', 'Depósito', eur(l.deposito)) : ''}
      ${fila(`si ganas: ${plazoResto(l, regimenLO(l)).replace(/\.$/, '')}${judicial && puja < l.valor * .7 ? ' (por debajo del 70 %, antes de aprobarse hay al menos 10 días hábiles para que el deudor mejore la oferta)' : ''}`, 'El resto de la puja', eur(resto))}
      ${c.itp ? fila(`${titulo}, en el plazo de ${l.ccaa === 'País Vasco' ? 'la Hacienda Foral del territorio donde está (Álava, Bizkaia o Gipuzkoa)' : l.ccaa === 'Navarra' ? 'la Hacienda Foral de Navarra' : 'la comunidad autónoma donde está'} (normalmente un mes o 30 días hábiles)`, 'Impuesto de transmisiones', eur(c.itp)) : ''}
      ${c.reg ? fila(`${l.clase === 'judicial_apremio' ? 'al inscribir el decreto y el mandamiento de cancelación' : 'al inscribir la adjudicación'}, después de pagar el impuesto`, 'Registro (y notaría si la hay)', eur(c.reg)) : ''}
      ${c.extra ? fila('cuando toque: cargas que siguen, deudas de comunidad e IBI, abogado, reforma y otros de la calculadora', 'Lo demás', eur(c.extra)) : ''}
      <div class="l total"><span>En total</span><b>${eur(c.total)}</b></div></div>
      <p class="nota-peq">Con la puja de la calculadora (${eur(puja)}). Hasta saber si ganas sólo tienes inmovilizado el depósito; el resto tienes que tenerlo listo al aprobarse la puja: un préstamo rara vez llega a tiempo si no lo tienes ya preparado.</p>`;
  };
  // Simulador: 50, 60 y 70 % (y tu puja): si se aprueba, cuándo lo sabrías, lo que cuesta y lo que ganarías vendiendo
  let simCuenta = null;  // la cuenta de vender de «Mercado de la zona» (la pone zona())
  const pintarSim = () => {
    const caja = $('#sim'); if (!caja || !l.valor) return;
    const tuya = st().puja, reg = regimenLO(l).tipo, pp = PARECIDAS[l.uid];
    // con las reglas antiguas hay que «superar» el 50 % (con las nuevas basta llegar): si no son seguro las nuevas, un euro más
    const filas = [50, 60, 70].map(p => p === 50 && reg !== 'nuevo'
      ? { p: 50, puja: Math.floor(l.valor / 2 + 1e-6) + 1, mas: true } : { p, puja: Math.ceil(l.valor * p / 100 - 1e-6) });
    if (tuya > 0 && !filas.some(f => Math.abs(f.puja - tuya) < 1)) filas.push({ p: tuya / l.valor * 100, puja: tuya, tuya: true });
    filas.sort((a, b) => a.puja - b.puja);
    const color = { bien: 'var(--ok)', duda: 'var(--duda)', mal: 'var(--mal)' };
    // dos columnas que se reparten el ancho: una respuesta larga no aplasta la etiqueta
    const fila = (et, val) => `<div class="l" style="grid-template-columns:minmax(110px,1fr) minmax(0,1.4fr)"><span>${et}</span><b style="text-align:right">${val}</b></div>`;
    const html = filas.map(f => {
      const v = evaluarPuja(l, f.puja), c = costeCompra(f.puja), g = simCuenta ? simCuenta(f.puja) : null, op = opcionesPuja(pp, f.p);
      const cuando = f.p >= 70 - EPS ? 'En uno o dos días, si nadie puja más'
        : reg === 'anterior' ? 'Unas 3–5 semanas: 10 días hábiles del deudor, 5 del acreedor y el decreto'
        : reg === 'nuevo' ? 'Unas 3–4 semanas: 10 días del deudor y el decreto' : 'Unas semanas: hay plazos para el deudor y el acreedor';
      return `<div style="border-top:1px solid var(--line);padding:10px 0 4px">
        <b>${f.tuya ? `Tu puja · ${eur(f.puja)} (${pctTxt(f.p)} %)` : f.mas ? `Justo por encima del 50 % · ${eur(f.puja)}` : `${pctTxt(f.p)} % · ${eur(f.puja)}`}</b>
        <div class="costes" style="margin-top:6px">
          ${fila('¿Se aprueba?', `<span style="color:${color[v.nivel] || 'inherit'}">${esc(v.titulo)}</span>`)}
          ${fila('Cuándo lo sabrías', cuando)}
          ${fila('Te cuesta en total', eur(c.total))}
          ${fila('Si lo vendes, te quedas', g ? `<span style="color:${g.beneficio >= 0 ? 'var(--ok)' : 'var(--mal)'}">${eur(g.beneficio)}</span> (${num(g.roi * 100, 1)} %)` : '—')}
          ${op ? fila('En las parecidas habría sido la más alta', `${op.gana} de ${op.total}`) : ''}
        </div></div>`;
    }).join('');
    const deuda = l.deuda_lote ?? (l.n_lotes === 1 ? l.deuda : null), rec = deuda && l.reclamado > deuda ? l.reclamado : null;
    const deudor = deuda ? `Para quedarse el inmueble, al deudor le basta con pagar ${rec ? `lo reclamado con intereses y costas (unos <b>${eur(rec)}</b>, según el edicto)` : `<b>${eur(deuda)}</b> más intereses y costas`} antes de que se apruebe la puja. Por debajo del 70 % tiene además 10 días hábiles para traer a alguien que pague más que tú y llegue al 70 % o cubra toda la deuda: cuanto más bajes, más le compensa buscarlo. ` : '';
    caja.innerHTML = html + `<p class="nota-peq">${deudor}«Te cuesta» suma lo apuntado en «Lo que cuesta de verdad»; «Si lo vendes» usa el precio de venta y los gastos de <a href="#${slug(l.uid)}" data-ir="s-zona">Mercado de la zona</a>${simCuenta ? '' : ' (escribe allí un precio de venta para verlo)'}.${pp && !pp.pocas && pp.ratios ? ` «Las parecidas» son ${pp.ratios.length + pp.nSin} subastas cerradas ${esc(pp.donde)} del último año, y las que quedaron sin pujas cuentan como ganadas: es una pista de cuánta competencia suele haber, no una probabilidad.` : ''}</p>`;
  };
  alParecidas = uid => { if (uid === l.uid) pintarSim(); };
  const recalcular = (puja, apuntar = true) => {
    puja = Math.max(0, Math.round(aNum(puja)) || 0);
    if (apuntar) { st().puja = puja; guardar(); }
    $('#p-eur').textContent = eur(puja);
    $('#p-pct').textContent = l.valor ? `${pctTxt(puja / l.valor * 100)} % del valor de subasta` : '';
    $('#p-rango').value = puja;
    if (document.activeElement !== $('#p-num')) $('#p-num').value = enCampo(puja);
    const v = evaluarPuja(l, puja);
    $('#p-ver').className = 'veredicto ' + v.nivel;
    $('#p-ver').innerHTML = `<h4>${esc(v.titulo)}</h4><p style="margin:0">${esc(v.texto)}</p><p class="nota-peq" style="margin:6px 0 0">${esc(v.art)}</p>`;
    const tipoTxt = $('#c-tipo').value.trim(), tipo = tipoTxt === '' || isNaN(aNum(tipoTxt)) ? null : aNum(tipoTxt);
    const { itp, reg, total, base } = costeCompra(puja, tipo);
    $('#c-puja').textContent = eur(puja); $('#c-itp').textContent = eur(itp); $('#c-reg').textContent = eur(gastosRegistro(puja)); $('#c-total').textContent = eur(total);
    $('#c-margen').innerHTML = (base > puja ? `<b>El ITP se calcula sobre el valor de referencia (${eur(base)})</b>, que es mayor que tu puja. ` : '')
      + `Con este total, la cuenta de vender (margen y rentabilidad) está en <a href="#${slug(l.uid)}" data-ir="s-zona">Mercado de la zona</a>.`;
    const dep = l.deposito || 0;
    const judicial = l.clase === 'judicial_apremio';
    $('#c-pasos').innerHTML = [
      ['Depósito', dep, 'Antes de pujar. Se devuelve si no ganas, salvo que pidas reservar tu postura.'],
      ['Resto de la puja', Math.max(puja - dep, 0), judicial ? `${({ anterior: '40 días desde que se aprueba el remate', nuevo: '20 días hábiles desde el cierre si llegas al 70 % del valor (si no, desde que se aprueba el remate)' })[regimenLO(l).tipo] || '20 días hábiles desde el cierre si llegas al 70 % (40 desde la aprobación del remate si es del régimen anterior)'}. Si no pagas a tiempo, pierdes el depósito.` : 'En el plazo que fijen las condiciones de la subasta. Si no pagas, pierdes el depósito.'],
      [`ITP (${pctN(Math.round((base ? itp / base * 100 : (tipo == null ? l.itp.tipo : tipo)) * 100) / 100)} %${base > puja ? ' del valor de referencia' : ''})`, itp, 'Tras la adjudicación, normalmente en 30 días hábiles.'],
      ['Registro y gestoría', reg, 'Inscripción del decreto de adjudicación y cancelación de cargas.'],
    ].map(([p, imp, n]) => `<li><div><b>${p}</b><small>${n}</small></div><b>${eur(imp)}</b></li>`).join('');
    zona(puja, tipo); alquiler(puja, tipo);
  };
  $('#p-rango').addEventListener('input', e => recalcular(e.target.value));
  $('#p-num').addEventListener('input', e => recalcular(e.target.value));
  $('#p-num').addEventListener('blur', e => { e.target.value = enCampo(S.calc[l.uid]?.puja ?? pujaIni); });
  $$('[data-puja]', f).forEach(b => b.addEventListener('click', () => recalcular(Math.ceil(+b.dataset.puja))));
  recalcularFicha = recalcular;
  // la reforma por niveles: escribe en «Reforma» (y eso es lo que cuenta en el total)
  const ponerReforma = () => {
    const nivel = $('#c-ref-nivel')?.value || '', m2r = aNum($('#c-ref-m2')?.value), eurM = aNum($('#c-ref-eur')?.value);
    st().refNivel = nivel || null; st().refM2 = isNaN(m2r) ? null : m2r; st().refEur = isNaN(eurM) ? null : eurM;
    const precioM2 = !isNaN(eurM) && eurM > 0 ? eurM : (REFORMA.find(r => r[0] === nivel) || [])[2];
    if (precioM2 && m2r > 0) {
      const total = Math.round(m2r * precioM2 / 100) * 100;
      $('#c-reforma').value = enCampo(total); st().reforma = total;
      $('#c-ref-cuenta').textContent = `${num(m2r)} m² × ${num(precioM2)} €/m² = ${eur(total)}, puesto en «Reforma».`;
    }
    guardar(); recalcular(st().puja ?? pujaIni, false);
  };
  ['c-ref-nivel', 'c-ref-m2', 'c-ref-eur'].forEach(id => $('#' + id)?.addEventListener(id === 'c-ref-nivel' ? 'change' : 'input', ponerReforma));
  [['c-tipo', 'tipo'], ['c-vref', 'vref'], ['c-notaria', 'notaria'], ['c-cargas', 'cargas'], ['c-deudas', 'deudas'], ['c-ibi', 'ibi'], ['c-abogado', 'abogado'],
   ['c-reforma', 'reforma'], ['c-otros', 'otros']].filter(([id]) => $('#' + id)).forEach(([id, k]) =>
    // Cargas vacías cuentan 0 (como en el total); sin tocar, las del anuncio
    $('#' + id).addEventListener('input', e => { const v = aNum(e.target.value); st()[k] = isNaN(v) ? (k === 'cargas' ? 0 : null) : v; guardar(); recalcular(st().puja ?? pujaIni, false); }));
  // Mercado de la zona: precios de referencia, subastas cercanas y la cuenta de comprar para vender o alquilar
  let ref = null, preciosListos = false;
  const m2 = sup;
  const usoCat = sinAcentos(cat?.uso || '');
  const esVivienda = l.tipo === 'Vivienda' && (!usoCat || /residencial|vivienda/.test(usoCat));
  const cuota = cuotaDe(l);
  const vpo = (l.cargas_doc?.graves || []).includes('Vivienda protegida') || /proteccion oficial|vivienda protegida|\bv\.?p\.?o\.?\b|precio tasado/.test(sinAcentos(`${l.titulo} ${l.descripcion || ''}`));
  /* Préstamo a cuota fija (sistema francés) sobre un % de la puja. null si no hay préstamo */
  const leerC = (id, def) => { const e = $('#' + id); if (!e) return def; const v = aNum(e.value); return isNaN(v) || e.value.trim() === '' ? def : v; };
  const hipoteca = puja => {
    const pct = Math.min(100, Math.max(0, leerC('h-pct', S.fin.pct))) / 100;  // vacío: tu hipoteca de la lista
    if (!pct || !(puja > 0)) return null;
    const P = Math.round(puja * pct), tasa = Math.min(30, Math.max(0, leerC('h-int', S.fin.int))), i = tasa / 100 / 12;
    const anios = Math.min(40, Math.max(1, leerC('h-anios', S.fin.anios))), n = Math.round(anios * 12);
    const cuota = i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n;
    const saldo = m => i ? P * Math.pow(1 + i, m) - cuota * (Math.pow(1 + i, m) - 1) / i : P - cuota * m;  // lo que queda por devolver tras m cuotas
    const intereses = m => { m = Math.min(n, Math.max(0, m)); return cuota * m - (P - saldo(m)); };  // intereses pagados en las m primeras cuotas
    return { pct, P, tasa, anios, n, cuota, saldo, intereses, gastos: Math.max(0, leerC('h-gastos', 600)) };
  };
  const pintarHip = puja => {
    const caja = $('#h-res'); if (!caja) return;
    const h = hipoteca(puja);
    caja.innerHTML = h ? `<p style="margin:0">Préstamo de <b>${eur(h.P)}</b>: cuota de <b>${eur(Math.round(h.cuota))}</b> al mes durante ${num(h.anios, h.anios % 1 ? 1 : 0)} años (${eur(Math.round(h.cuota * h.n - h.P))} de intereses en total si no lo amortizas antes).</p>` : '';
  };
  // cada vez que cambia la cuenta de vender (precio, gastos, referencias), el simulador se repinta con ella
  zona = (puja, tipo) => { zonaCuenta(puja, tipo); pintarSim(); pintarPagos(); };
  const zonaCuenta = (puja, tipo) => {
    pintarHip(puja);
    simCuenta = null;
    const caja = $('#z-res'); if (!caja) return;
    const pv = aNum($('#z-m2').value) || (esVivienda ? ref?.m2Est : null);
    const estimada = pv && m2 && cuota === 1 && !vpo ? Math.round(pv * m2 / 1000) * 1000 : null;
    // si la estimación es muchas veces el valor de subasta, algo no cuadra (una parte, un trastero mal medido…)
    const rara = estimada && l.valor && (estimada > l.valor * 3 || estimada < l.valor / 3);
    const venta = aNum($('#z-venta').value) || (rara ? null : estimada);
    if (!venta) { caja.innerHTML = `<p class="nota-peq">${vpo ? 'Parece vivienda protegida: su precio de venta está limitado. ' : ''}${cuota !== 1 ? `Se subasta sólo una parte del inmueble${cuota ? ` (el ${pctTxt(cuota * 100)} %)` : ''}: venderla por separado es difícil y su precio no sale de multiplicar. ` : rara ? `La estimación (${eur(estimada)}, con ${num(m2)} m²) se aleja demasiado del valor de subasta (${eur(l.valor)}): algo no cuadra (quizá la superficie no es la de la vivienda o no se subasta entera). ` : ''}Escribe un precio de venta${esVivienda ? ' (o un precio por m²)' : ''} para hacer la cuenta.</p>`; return; }
    const leer = (id, def) => { const v = aNum($('#' + id).value); return isNaN(v) || $('#' + id).value.trim() === '' ? def : v; };
    const meses = leer('z-meses', /ocupad/i.test(l.posesion || '') ? 12 : 6) || 1;
    const gmes = leer('z-mes', Math.round((m2 || 80) * 1.5)), com = leer('z-com', 3.63) / 100;
    const plus = leer('z-plus', 0), obj = leer('z-obj', 20) / 100, tipoImp = leer('z-imp', null);
    const cuenta = p => {
      const c = costeCompra(p, tipo), tenencia = meses * gmes, inversion = c.total + tenencia;
      const neta = venta * (1 - com) - plus, ganancia = Math.max(0, neta - c.total), irpf = tipoImp == null ? irpfAhorro(ganancia, S.irpf) : ganancia * tipoImp / 100;
      const beneficio = neta - inversion - irpf;
      return { c, tenencia, inversion, neta, irpf, beneficio, roi: beneficio / inversion };
    };
    simCuenta = cuenta;
    const r = cuenta(puja);
    let lo = 0, hi = Math.max(venta, l.valor || 0) * 1.2;  // la puja más alta que aún da la rentabilidad que buscas
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (cuenta(mid).roi >= obj) lo = mid; else hi = mid; }
    const maxPuja = cuenta(lo).roi >= obj ? Math.floor(lo / 100) * 100 : null;
    const anual = r.inversion > 0 && r.roi > -1 ? Math.pow(1 + r.roi, 12 / meses) - 1 : null;
    caja.innerHTML = `<div class="costes">
      <div class="l"><span>Comprar (puja ${eur(puja)} + impuestos, registro, cargas, deudas y reforma)</span><b>${eur(r.c.total)}</b></div>
      <div class="l"><span>${num(meses)} meses de gastos hasta vender</span><b>${eur(r.tenencia)}</b></div>
      <div class="l total"><span>Lo que pones</span><b>${eur(r.inversion)}</b></div>
      <div class="l"><span>Venta (${eur(venta)}) menos comisión${plus ? ' y plusvalía' : ''}</span><b>${eur(r.neta)}</b></div>
      <div class="l"><span>IRPF de la ganancia (${tipoImp == null ? `escala del ahorro, ${ESCALAS_AHORRO[S.irpf]?.nombre || 'resto de España'}` : num(tipoImp, 1) + ' %'})</span><b>${eur(r.irpf)}</b></div>
      <div class="l total"><span>Te quedas</span><b style="color:${r.beneficio >= 0 ? 'var(--ok)' : 'var(--mal)'}">${eur(r.beneficio)}</b></div></div>
      <p style="margin:8px 0 0"><b>${num(r.roi * 100, 1)} %</b> sobre lo que pones${anual != null && meses && Math.abs(r.roi) < 3 ? ` (≈ ${num(anual * 100, 1)} % al año)` : ''}.
      ${maxPuja != null ? `Para ganar al menos un ${num(obj * 100)} %, no pases de <b>${eur(maxPuja)}</b> de puja${l.valor ? ` (${pctTxt(maxPuja / l.valor * 100)} % del valor de subasta)` : ''}.` : `Con ese precio de venta no llegas al ${num(obj * 100)} % ni pujando muy poco.`}</p>
      ${(() => {
        const h = hipoteca(puja); if (!h) return '';
        const m = Math.min(meses, h.n), intereses = h.intereses(m), cuotas = h.cuota * m;
        const bolsillo = r.c.total - h.P + h.gastos + r.tenencia + cuotas;  // lo que sale de tu bolsillo hasta vender
        const gana = r.beneficio - intereses - h.gastos, roi = bolsillo > 0 ? gana / bolsillo : null;
        return `<h4 style="margin:14px 0 4px">Con el préstamo (${pctTxt(h.pct * 100)} % de la puja al ${num(h.tasa, h.tasa % 1 ? 2 : 0)} %)</h4><div class="costes">
          <div class="l"><span>Pones de tu bolsillo (lo que no cubre el préstamo, sus gastos, ${num(m)} cuotas y los gastos hasta vender)</span><b>${eur(bolsillo)}</b></div>
          <div class="l"><span>Intereses en esos ${num(m)} meses${h.gastos ? ' y gastos del préstamo' : ''}</span><b>− ${eur(intereses + h.gastos)}</b></div>
          <div class="l"><span>Al vender devuelves lo que queda del préstamo</span><b>${eur(h.saldo(m))}</b></div>
          <div class="l total"><span>Te quedas</span><b style="color:${gana >= 0 ? 'var(--ok)' : 'var(--mal)'}">${eur(gana)}</b></div></div>
          <p style="margin:8px 0 0">${roi != null ? `<b>${num(roi * 100, 1)} %</b> sobre tu dinero, frente al ${num(r.roi * 100, 1)} % sin préstamo: ${roi > r.roi ? 'el préstamo multiplica lo que ganas, y también lo que perderías si la venta sale peor.' : 'con estos números el préstamo no te compensa.'}` : ''}</p>
          <p class="nota-peq">Al vender antes de tiempo el banco puede cobrar una comisión por amortizar (con límites por ley en la vivienda): pregúntala. El impuesto de la ganancia se ha dejado igual (los intereses no restan de la ganancia de una venta).</p>`;
      })()}
      <p class="nota-peq" style="margin-top:8px">¿Y si en vez de venderlo lo alquilas? Mira la <a href="#${slug(l.uid)}" data-ir="t-alquiler">estrategia de alquiler</a>, justo debajo.</p>
      <p class="nota-peq">Cuenta orientativa${hipoteca(puja) ? '' : ', sin financiación (la puedes añadir en «Financiación», arriba)'}. Si dejas vacío el impuesto se usa la escala del ahorro de 2026 de donde haces la declaración (eliges arriba: resto de España del 19 al 30 %, País Vasco del 19 al 28 %, Navarra del 20 al 28 %), como si esta venta fuera tu única ganancia del año; si compras con una sociedad, paga Impuesto de Sociedades. La plusvalía municipal la pone el ayuntamiento: si ganas, pagas por la parte de la ganancia que corresponde al suelo (o por el valor catastral del suelo, lo que te salga menos), así que pídele el cálculo o usa su simulador y escríbelo arriba.</p>`;
  };
  alquiler = (puja, tipo) => {
    const refC = $('#a-ref'), caja = $('#a-res'); if (!caja) return;
    const sirve = esVivienda && cuota === 1 && !vpo;
    const { renta, ae, rentaAeat, estV, rara, estimada } = rentaDeRef(ref, m2, l.valor, sirve);
    const dondeA = ae ? (ae.nivel === 'cp' ? `el código postal ${esc(l.cp)}` : esc(ref.municipioAeat || l.localidad || 'el municipio')) : '';
    if (!preciosListos && sirve) refC.innerHTML = '<p class="nota-peq">Cargando alquileres de referencia…</p>';
    else refC.innerHTML = !sirve ? `<p class="nota-peq">${vpo ? 'Parece vivienda protegida: su alquiler también puede estar limitado (pregúntalo en la consejería de vivienda). ' : cuota !== 1 ? 'Se subasta sólo una parte del inmueble: no se puede alquilar por tu cuenta sin los demás dueños. ' : 'Los alquileres oficiales de referencia son de vivienda. '}Escribe tú el alquiler para hacer la cuenta.</p>`
      : !renta && !ae ? `<p class="nota-peq">${ref?.hayAlq && !m2 ? 'Hay alquileres de referencia de este municipio, pero sin la superficie de la vivienda no se pueden aplicar' : 'No hay alquileres de referencia para este municipio'}${l.ccaa === 'País Vasco' ? ' (el Gobierno Vasco publica los de cada municipio en su <a href="https://www.euskadi.eus/estadisticas-vivienda/" target="_blank" rel="noopener">Estadística del Mercado de Alquiler</a>)' : l.ccaa === 'Navarra' ? ' (Nastat, la estadística de Navarra, los publica por municipio en su web)' : ''}: escribe el que veas en anuncios de la zona.</p>`
      : `<div class="lista-def" style="margin-top:8px">
        ${ae ? `<div><small>Contratos nuevos en ${dondeA} (Hacienda, ${ae.anio})</small><span><b>${eur(ae.alqN)}</b> al mes de media por ${num(ae.m2N)} m²${rentaAeat ? ` → unos <b>${eur(Math.round(rentaAeat / 10) * 10)}</b> por los ${num(m2)} m² de esta` : ''}</span></div>
          <div><small>Rentabilidad bruta media allí (Hacienda)</small><span><b>${num(ae.rentN, 1)} %</b> en los contratos nuevos (${num(ae.rent, 1)} % en todos). Ojo: está calculada sobre el valor de referencia del Catastro (el 90 % del de mercado), sin impuestos ni gastos de compra, así que sale más alta que la tuya de abajo.</span></div>` : ''}
        ${renta ? `<div><small>Índice de referencia del Ministerio (SERPAVI ${ref.anioAlq || ''}${ref.municipio ? ', ' + esc(ref.municipio) : ''})</small><span><b>${eur(Math.round(renta.med / 10) * 10)}</b> al mes para ${m2 ? num(m2) + ' m²' : 'esta superficie'} (la mitad de los contratos, entre ${eur(Math.round(renta.p25 / 10) * 10)} y ${eur(Math.round(renta.p75 / 10) * 10)})</span></div>` : ''}</div>`;
    const leer = (id, def) => { const v = aNum($('#' + id).value); return isNaN(v) || $('#' + id).value.trim() === '' ? def : v; };
    if (sirve && rara && preciosListos) refC.insertAdjacentHTML('beforeend', `<p class="nota-peq" style="margin-top:6px"><b>Ojo:</b> con ${num(m2)} m² saldría un inmueble de unos ${kEur(estV)}, muy lejos del valor de subasta (${eur(l.valor)}): seguramente la superficie no es la de la vivienda. Los alquileres de arriba están calculados con esos m²; escribe tú el alquiler.</p>`);
    const mes = leer('a-renta', estimada);
    $('#a-renta').placeholder = estimada ? `estimado: ${num(estimada)}` : 'escríbelo';
    if (!mes) { caja.innerHTML = ''; return; }
    const gastos = leer('a-gastos', Math.round(mes * 12 * .15)), vacio = Math.min(12, Math.max(0, leer('a-vacio', 1))), obj = leer('a-obj', 5) / 100;
    $('#a-gastos').placeholder = `15 %: ${num(Math.round(mes * 12 * .15))}`;
    const cuenta = p => { const c = costeCompra(p, tipo), ingresos = mes * (12 - vacio), neto = ingresos - gastos;
      return { c, ingresos, neto, bruta: mes * 12 / c.total, netaR: neto / c.total }; };
    const r = cuenta(puja);
    const techo = Math.max(l.valor || 0, puja, estV || 0) * 3;  // hasta dónde se busca la puja más alta que aún da el objetivo
    let lo = 0, hi = techo;
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (cuenta(mid).netaR >= obj) lo = mid; else hi = mid; }
    const tope = lo >= techo * .999;  // ni pujando el techo baja del objetivo
    const maxPuja = cuenta(lo).netaR >= obj && lo > 0 ? Math.floor(lo / 100) * 100 : null;
    // la misma cuenta, comprándolo a precio de mercado: con su ITP, registro, reforma y otros, pero sin lo que sólo se paga por
    // venir de una subasta (cargas que sobreviven, deudas de comunidad e IBI, abogado y desalojo)
    const soloSubasta = ['c-cargas', 'c-deudas', 'c-ibi', 'c-abogado'].reduce((t, id) => t + (aNum($('#' + id)?.value) || 0), 0);
    const mercadoR = estV && !rara && sirve ? (() => { const pm = Math.round(estV / 1000) * 1000, c = costeCompra(pm), total = c.total - soloSubasta;
      return { bruta: mes * 12 / total }; })() : null;
    caja.innerHTML = `<div class="costes">
      <div class="l"><span>Lo que pones (puja ${eur(puja)} + impuestos, registro, cargas, deudas y reforma)</span><b>${eur(r.c.total)}</b></div>
      <div class="l"><span>Cobras al año (${num(12 - vacio, vacio % 1 ? 1 : 0)} meses de ${eur(mes)})</span><b>${eur(r.ingresos)}</b></div>
      <div class="l"><span>Gastos del propietario</span><b>− ${eur(gastos)}</b></div>
      <div class="l total"><span>Neto al año</span><b style="color:${r.neto >= 0 ? 'var(--ok)' : 'var(--mal)'}">${eur(r.neto)}</b></div></div>
      <p style="margin:8px 0 0">Rentabilidad bruta del <b>${num(r.bruta * 100, 1)} %</b> y neta del <b>${num(r.netaR * 100, 1)} %</b> (antes de impuestos)${r.neto > 0 ? `: recuperas lo que pones en unos ${num(r.c.total / r.neto, 0)} años` : ''}.
      ${mercadoR ? `Comprándolo a precio de mercado (unos ${kEur(estV)}, sin las cargas ni deudas que trae la subasta) sacarías un ${num(mercadoR.bruta * 100, 1)} % bruto: ${Math.abs(r.bruta - mercadoR.bruta) < .002 ? 'lo mismo.' : r.bruta > mercadoR.bruta ? `la subasta te da ${num((r.bruta - mercadoR.bruta) * 100, 1)} puntos más.` : `con esta puja sacas ${num((mercadoR.bruta - r.bruta) * 100, 1)} puntos menos.`}` : ''}
      ${maxPuja != null ? (tope ? `Incluso pujando ${kEur(maxPuja)} sacarías más de un ${num(obj * 100, 1)} % neto: revisa el alquiler y los m².` : `Para sacar al menos un ${num(obj * 100, 1)} % neto, no pases de <b>${eur(maxPuja)}</b> de puja${l.valor ? ` (${pctTxt(maxPuja / l.valor * 100)} % del valor de subasta)` : ''}.`) : `Con ese alquiler no llegas al ${num(obj * 100, 1)} % neto ni pujando muy poco.`}</p>
      <ul class="nota-peq" style="padding-left:18px;margin:8px 0 0">
        <li>El rendimiento neto tributa en el IRPF (base general). Si el inquilino vive allí, en territorio común se reduce un 50 % (hasta un 90 % en algunos casos de la Ley 12/2023); en el País Vasco y Navarra mandan sus normas forales.</li>
        <li>Si el municipio está declarado zona de mercado tensionado, en los contratos nuevos el alquiler puede estar limitado por el índice de referencia del Ministerio: compruébalo antes de contar con más.</li>
        ${ocupada(l) ? '<li>Ahora tiene ocupantes: hasta recuperar la posesión no cobras nada (pon más meses vacía).</li>' : ''}
        <li>Los alquileres de referencia son de ${ae?.anio || ref?.anioAlq || 'hace un par de años'} y desde entonces han subido, mientras que el precio sí está al día: la cuenta sale prudente.</li>
        <li>${hipoteca(puja) ? 'Sin' : 'Sin financiación (la puedes añadir en «Financiación», arriba) ni'} seguro de impago (suele costar un 3-5 % del alquiler).</li></ul>
      ${(() => {
        const h = hipoteca(puja); if (!h) return '';
        const bolsillo = r.c.total - h.P + h.gastos, int1 = h.intereses(12), flujo = r.neto - h.cuota * 12;
        const roe = bolsillo > 0 ? (r.neto - int1) / bolsillo : null;
        return `<h4 style="margin:14px 0 4px">Con el préstamo (${pctTxt(h.pct * 100)} % de la puja al ${num(h.tasa, h.tasa % 1 ? 2 : 0)} %)</h4><div class="costes">
          <div class="l"><span>Pones de tu bolsillo (lo que no cubre el préstamo y sus gastos)</span><b>${eur(bolsillo)}</b></div>
          <div class="l"><span>Cuotas al año (${eur(Math.round(h.cuota))} al mes)</span><b>− ${eur(h.cuota * 12)}</b></div>
          <div class="l total"><span>Te queda al año después de la cuota</span><b style="color:${flujo >= 0 ? 'var(--ok)' : 'var(--mal)'}">${eur(flujo)}</b></div></div>
          <p style="margin:8px 0 0">${roe != null ? `Rentabilidad sobre tu dinero del <b>${num(roe * 100, 1)} %</b> el primer año (el neto menos ${eur(int1)} de intereses, sobre lo que pones), frente al ${num(r.netaR * 100, 1)} % sin préstamo. ` : ''}${flujo < 0 ? `<b>La renta no paga la cuota:</b> pondrías ${eur(-flujo / 12)} al mes de tu bolsillo.` : 'La renta paga la cuota.'}</p>
          <p class="nota-peq">Los intereses se restan del rendimiento del alquiler en el IRPF; la parte de la cuota que devuelve capital no es un gasto, es ahorro que recuperas al vender.</p>`;
      })()}`;
  };
  [['h-pct', 'hipPct'], ['h-int', 'hipInt'], ['h-anios', 'hipAnios'], ['h-gastos', 'hipGastos']].forEach(([id, k]) =>
    $('#' + id).addEventListener('input', e => { const v = aNum(e.target.value); st()[k] = isNaN(v) ? null : v; guardar(); const p = S.calc[l.uid]?.puja ?? pujaIni; zona(p); alquiler(p); }));
  [['a-renta', 'alquiler'], ['a-gastos', 'gastosAlq'], ['a-vacio', 'vacio'], ['a-obj', 'objAlq']].forEach(([id, k]) =>
    $('#' + id).addEventListener('input', e => { const v = aNum(e.target.value); st()[k] = isNaN(v) ? null : v; guardar(); alquiler(S.calc[l.uid]?.puja ?? pujaIni); }));
  const pintarValor = () => {
    const caja = $('#z-valor'); if (!caja) return;
    if (!ref) { caja.innerHTML = '<p class="nota-peq">No hay precios de referencia para esta provincia todavía.</p>'; return; }
    if (!esVivienda) { caja.innerHTML = `<p class="nota-peq">Los precios oficiales de referencia son de vivienda (en ${esc(l.provincia || 'la provincia')}, ${eur(ref.m2Prov)}/m² de tasación media): para ${esc((l.tipo || 'este tipo de inmueble').toLowerCase())} no sirven. Mira lo que se anuncia cerca y escribe abajo el precio por m² o de venta que veas razonable.</p>`; return; }
    const est = ref.m2Est && m2 ? Math.round(ref.m2Est * m2 / 1000) * 1000 : null;
    const ae = ref.deAeat ? ref.aeat : null;
    caja.innerHTML = `<div class="datos" style="margin-top:8px">
      <div><small>Tasación media en ${esc(l.provincia || 'la provincia')} (${esc(ref.periodo)})</small><b>${eur(ref.m2Prov)}/m²</b></div>
      ${ae ? `<div><small>Valor de referencia del Catastro en ${ae.nivel === 'cp' ? 'el código postal ' + esc(l.cp) : esc(ref.municipioAeat)} (Hacienda, ${ae.anio})</small><b>${eur(Math.round(ae.vrefM2))}/m²</b></div>
      <div><small>Precio de mercado estimado hoy</small><b>${eur(ref.m2Est)}/m²</b></div>`
      : ref.deEus ? `<div><small>Compraventas de vivienda ${ref.eus.tipo === 'usadas' ? 'usada' : 'libre (nueva y usada)'} ${ref.eus.nivel === 'municipio' ? 'en ' + esc(ref.eus.zona) : ref.eus.nivel === 'area' ? (ref.eus.sin ? `en el resto del área de ${esc(ref.eus.zona)} (sin ${esc(ref.eus.sin.join(', '))})` : 'en el área de ' + esc(ref.eus.zona)) : 'en ' + esc(l.provincia || 'la provincia') + ' fuera de la capital'} (Gobierno Vasco, ${esc(ref.eus.periodo || '')})</small><b>${eur(Math.round(ref.eus.m2))}/m²</b></div>
      ${ref.eus.factor ? `<div><small>Ajustado a ${esc(ref.eus.nombre)} por su alquiler (${ref.eus.factor >= 1 ? '+' : ''}${num((ref.eus.factor - 1) * 100)} % sobre la media del área)</small><b>${eur(ref.eus.propia)}/m²</b></div>` : ''}
      ${ref.eus.otra ? `<div><small>Tasación de ${esc(l.provincia || 'la provincia')} ajustada por el alquiler de ${esc(ref.municipio || ref.eus.nombre)}: más baja, es la que usan las cuentas</small><b>${eur(ref.eus.otra)}/m²</b></div>` : ''}`
      : `<div><small>${ref.factor ? `Ajustada a ${esc(ref.municipio)} (su alquiler, ${ref.factor >= 1 ? '+' : ''}${num((ref.factor - 1) * 100)} % sobre la provincia)` : 'Sin datos del municipio: la de la provincia'}</small><b>${eur(ref.m2Est)}/m²</b></div>`}
      <div><small>Superficie</small><b>${m2 ? num(m2) + ' m²' : '—'}</b></div>
      <div><small>Valor estimado</small><b>${vpo ? 'No aplica: protegida' : est ? (ref.rango ? `${kEur(ref.rango[0] * m2)} – ${kEur(ref.rango[1] * m2)}` : `${kEur(est * .85)} – ${kEur(est * 1.15)}`) : '—'}</b></div></div>
      ${vpo ? `<p class="nota-peq" style="margin-top:8px"><b>Ojo: parece vivienda protegida.</b> Su precio de venta (y a veces quién puede comprarla) lo limita la comunidad autónoma, así que esta estimación de mercado libre no vale. Pregunta su precio máximo en la consejería de vivienda.</p>` : ''}
      ${cuota !== 1 ? `<p class="nota-peq" style="margin-top:8px"><b>Ojo:</b> se subasta sólo una parte del inmueble${cuota ? ` (el ${pctTxt(cuota * 100)} %)` : ''}; el valor estimado es del inmueble entero.</p>` : ''}
      ${est && l.valor && cuota === 1 && !vpo && (est > l.valor * 3 || est < l.valor / 3) ? `<p class="nota-peq" style="margin-top:8px"><b>Ojo:</b> la estimación se aleja mucho del valor de subasta: comprueba la superficie (${num(m2)} m²), que puede no ser la de la vivienda.</p>` : ''}
      ${est && l.valor && cuota === 1 && !vpo ? `<p class="nota-peq" style="margin-top:8px">El valor de subasta (${eur(l.valor)}) es el ${pctTxt(l.valor / est * 100)} % de lo estimado${l.tasacion ? `; la tasación del anuncio, ${eur(l.tasacion)}` : ''}.</p>` : ''}
      ${ae ? `<p class="nota-peq">El valor de referencia es el precio que el Catastro fija para cada inmueble con las compraventas reales ante notario, rebajado un 10 % (por eso el de mercado es algo mayor). Es la media de las viviendas alquiladas de ${ae.nivel === 'cp' ? 'ese código postal' : 'ese municipio'} en ${ae.anio}${ae.sube !== 1 ? `, actualizada con lo que ha ${ae.sube > 1 ? 'subido' : 'bajado'} la tasación en la provincia desde ${ae.base}${ae.base < ae.anio ? ', el año de las compraventas con que se calculó' : ''} (${ae.sube > 1 ? '+' : ''}${num((ae.sube - 1) * 100)} %)` : ''}.</p>` : ref.deEus ? `<p class="nota-peq">Es el precio medio por m² construido de las compraventas de vivienda ${ref.eus.tipo === 'usadas' ? 'usada' : 'libre (nueva y usada, porque de usada sola hay pocas)'} inscritas en el Registro en el último año${ref.eus.nivel === 'area' ? `, en ${ref.eus.sin ? 'el resto del' : 'todo el'} área funcional de ${esc(ref.eus.zona)}${ref.eus.sin ? ', sin los municipios que tienen dato propio' : ''} (para ${esc(ref.eus.nombre)} solo no se publica)${ref.eus.factor ? `; como el área junta pueblos muy distintos, se ajusta con lo que se paga de alquiler en ${esc(ref.eus.nombre)} frente a la media del área` : ''}${ref.eus.otra ? `. La otra estimación oficial sale más baja y las cuentas usan esa, para no sobrevalorar: entre las dos está el valor estimado` : ''}` : ref.eus.nivel === 'resto' ? ` en ${esc(l.provincia || 'la provincia')} sin contar la capital (no se ha encontrado el municipio)` : ''}. Son precios reales de escritura, pero de todo tipo de pisos: el tuyo puede estar bastante por encima o por debajo.</p>`
        : FORAL.includes(l.ccaa) ? `<p class="nota-peq">${l.ccaa === 'Navarra' ? 'En Navarra no se publica una estadística abierta de precios de compraventa por municipio' : 'En el País Vasco Hacienda (la foral) no publica el valor de referencia, y no se han podido cargar los precios de compraventa del Gobierno Vasco para este municipio'}: la estimación sale de la tasación media de la provincia${ref.factor ? ', ajustada por lo que se paga de alquiler en el municipio' : ''}, así que compárala con lo que se anuncia cerca.</p>` : ''}
      <p class="nota-peq">Fuentes: Ministerio de Vivienda y Agenda Urbana (valor tasado por provincia y alquiler de referencia SERPAVI ${ref.anioAlq || ''} por municipio)${ae ? ` y Agencia Tributaria (Estadística de viviendas declaradas en el IRPF ${ae.anio})` : ''}${ref.deEus ? ' y Gobierno Vasco (Estadística de Compraventa de Inmuebles, con datos de los registradores)' : ''}. Es una media: el estado, la planta, el barrio y si está ocupada cambian mucho el precio.</p>`;
  };
  cargarPrecios(l.cod_prov).then(p => {
    preciosListos = true;
    if (!$('#z-valor') || !p) { pintarValor(); alquiler(st().puja ?? pujaIni); return; }
    ref = refPrecios(l, p, m2, cat);
    pintarValor(); zona(st().puja ?? pujaIni); alquiler(st().puja ?? pujaIni);
  });
  Promise.all([cargarMercado(), Promise.resolve(LOTES)]).then(([mer, todos]) => {
    const caja = $('#z-comp'); if (!caja) return;
    const nombres = x => sinAcentos(x).split(/\s*[\/-]\s*/).map(n => n.replace(/^(l'|la |el |los |las |les |els )/, '').trim()).filter(Boolean);
    const mios = new Set(nombres(l.localidad));
    const cerradas = (mer.filas || []).filter(f => f.estado === 'concluida' && f.cp === l.cod_prov && nombres(f.loc).some(n => mios.has(n)));
    const r = resumenMercado(cerradas);
    const cerca = l.lat ? todos.filter(o => o.uid !== l.uid && o.lat && distKm(l.lat, l.lon, o.lat, o.lon) <= 3).map(o => ({ o, d: distKm(l.lat, l.lon, o.lat, o.lon) })).sort((a, b) => a.d - b.d).slice(0, 8) : [];
    caja.innerHTML = `<p class="nota-peq" style="margin-top:6px">${cerradas.length ? `En ${esc(l.localidad)} se han cerrado <b>${cerradas.length}</b> subastas que tengamos anotadas${r.conDato ? `: ${fmtPct(r.sinPujas)} sin pujas${r.nPct >= 3 ? `, y en las que tuvieron pujas la máxima fue de mediana el ${fmtPct(r.pct)} del valor` : ''}${r.m2 ? ` (unos ${num(Math.round(r.m2 / 10) * 10)} €/m²)` : ''}` : ''}.` : `Todavía no hay subastas cerradas anotadas en ${esc(l.localidad || 'esta localidad')}.`}</p>
      ${cerca.length ? `<div class="lista-def" style="margin-top:8px">${cerca.map(({ o, d }) => `<div><small>${num(d, 1)} km · ${esc(o.tipo)} · ${o.fin ? 'cierra ' + dia(o.fin) : o.inicio ? 'abre ' + dia(o.inicio) : 'fechas por publicar'}</small><span><a href="#${slug(o.uid)}">${esc((o.direccion || o.titulo || '').slice(0, 60))}</a> · valor ${eur(o.valor)}</span></div>`).join('')}</div><p class="nota-peq">Otras subastas abiertas a menos de 3 km.</p>` : '<p class="nota-peq">No hay otras subastas abiertas a menos de 3 km.</p>'}`;
  });
  $('#z-terr')?.addEventListener('change', e => { S.irpf = e.target.value; guardar(); recalcular(st().puja ?? pujaIni, false); });
  [['z-m2', 'm2mercado'], ['z-venta', 'venta'], ['z-meses', 'meses'], ['z-mes', 'gmes'], ['z-com', 'comision'], ['z-plus', 'plusvalia'], ['z-obj', 'objetivo'], ['z-imp', 'impuesto']].forEach(([id, k]) =>
    $('#' + id).addEventListener('input', e => { const v = aNum(e.target.value); st()[k] = isNaN(v) ? null : v; guardar(); pintarValor(); zona(S.calc[l.uid]?.puja ?? pujaIni); }));
  recalcular(pujaIni, false);
  $('#b-3d')?.addEventListener('click', () => ver3D(l, plantasDe(l)));
  pintarParecidas(l);
  const im = $('#f-fachada');
  if (im) { im.addEventListener('error', () => im.remove()); if (im.complete && !im.naturalWidth) im.remove(); }
  $('#f-nota').addEventListener('input', e => { S.notas[l.uid] = e.target.value; guardar(); });
  if ($('#papel-subir')) $('#papel-subir').onclick = () => subirPapel(l);
  cargarCerca(l);
  const segCambio = () => {
    const fase = $('#s-fase').value;
    if (!fase) { delete S.fases[l.uid]; } else {
      S.fases[l.uid] = { ...(S.fases[l.uid] || {}), fase, paso: $('#s-paso-txt').value.trim(), fecha: $('#s-fecha').value || '', t: new Date().toISOString().slice(0, 10), foto: fotoDe(l.uid, S.fases[l.uid]) };
    }
    if (fase === 'ganada') guardarTras(l.uid, {});  // los plazos que ya se pueden calcular, para los avisos del ordenador
    $('#s-mas').hidden = !fase; guardar(); apuntarSeguidas(); pintarGuardadas();
  };
  ['#s-fase', '#s-paso-txt', '#s-fecha'].forEach(id => $(id).addEventListener(id === '#s-paso-txt' ? 'input' : 'change', segCambio));
  $$('[data-check]', f).forEach(x => x.addEventListener('change', () => { S.checks[l.uid] = $$('[data-check]', f).filter(c => c.checked).map(c => +c.dataset.check); guardar(); }));
  $('#f-volver').addEventListener('click', e => { e.preventDefault(); volver(); });
  $('#f-volver').focus({ preventScroll: true });
  $('#f-imprimir').addEventListener('click', () => imprimeMal() ? pdfFicha(l) : window.print());
  $('#f-hoja')?.addEventListener('click', () => abrirHojaPuja(l, costeCompra));
  $('#f-guion')?.addEventListener('click', () => abrirGuion(l));
  $('#f-comp').addEventListener('click', () => alternarComparar(l.uid));
  $('#f-cal')?.addEventListener('click', () => descargarIcs(l, regimen));
  atarVisita(l);
  $('#f-compartir').addEventListener('click', async () => {
    const datos = { title: l.titulo, text: `${l.titulo} · ${[l.localidad, l.provincia].filter(Boolean).join(', ')} · valor ${eur(l.valor)}`, url: location.href };
    if (navigator.share) { try { await navigator.share(datos); } catch (e) { /* cancelado */ } return; }
    copiar(`${datos.text}\n${datos.url}`, 'Enlace copiado');
  });
  $('#f-copiar').addEventListener('click', () => copiar([
    `${l.titulo} (${l.id}${l.lote ? `, lote ${l.lote}` : ''})`, [l.direccion, l.localidad, l.provincia].filter(Boolean).join(', '),
    `Valor de subasta: ${eur(l.valor)} · Depósito: ${eur(l.deposito)} · Cierra: ${fecha(l.fin)}`,
    ...l.riesgos.puntos.filter(p => p.nivel !== 'info').map(p => `- ${NIVEL[p.nivel]}: ${p.titulo}`),
    S.notas[l.uid] ? `Notas: ${S.notas[l.uid]}` : '', l.url].filter(Boolean).join('\n'), 'Resumen copiado'));
  const nav = $('#f-nav');
  const marcar = id => $$('a', nav).forEach(a => {
    a.classList.toggle('on', a.dataset.ir === id);
    if (a.dataset.ir !== id) return;
    const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
    if (r.left < n.left || r.right > n.right) nav.scrollBy({ left: r.left - n.left - (n.width - r.width) / 2, behavior: 'smooth' });
  });
  const obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) marcar(en.target.id); }), { root: f, rootMargin: '-40% 0px -55% 0px' });
  $$('.f-sec', f).forEach(s => obs.observe(s));
  if (l.lat && window.L) {
    const pr = sinAcentos(l.precision_geo), zoom = /parcela|portal|calle|direccion/.test(pr) ? 16 : /municipio|poblacion|pueblo|aproximada|localidad|codpost|codigo postal/.test(pr) ? 13 : 14;
    const mm = miniMapa = L.map('mini-mapa', { zoomControl: false, attributionControl: true, dragging: !L.Browser.mobile, scrollWheelZoom: false }).setView([l.lat, l.lon], zoom);
    mm.attributionControl.setPrefix(false);
    mm.createPane('provincias').style.zIndex = 150;
    L.geoJSON(PROV, { pane: 'provincias', interactive: false, style: ESTILO_PROV }).addTo(mm);
    capaTeselas('calle', true).addTo(mm);
    L.tileLayer.wms('https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx?', { layers: 'Catastro', format: 'image/png', transparent: true,
      maxZoom: 20, opacity: .85, attribution: 'Parcelas © Catastro' }).addTo(mm);
    L.marker([l.lat, l.lon], { icon: L.divIcon({ className: '', iconSize: null, html: `<span class="pin sel">${kEur(precio(l))}</span>` }) }).addTo(mm);
    setTimeout(() => { if (miniMapa === mm) mm.invalidateSize(); }, 50);
  }
}
/* El mini-mapa de la ficha se libera antes de borrar su sitio (si no, se van acumulando mapas) */
let miniMapa = null;
function quitarMiniMapa() {
  const m = miniMapa; miniMapa = null;
  try { m?.stop?.(); m?.remove(); } catch { /* ya no estaba en la página */ }
  const v = vista3d; vista3d = null;  // cada vista 3D gasta un contexto WebGL: el navegador sólo deja unos pocos
  try { v?.remove(); } catch { /* ya no estaba */ }
}

/* ---------- el edificio en 3D (volúmenes del Catastro sobre MapLibre, que se carga sólo si se pide) ---------- */
let vista3d = null;
const LIBS = {};
function cargarLib(js, css) {
  if (LIBS[js]) return LIBS[js];
  return LIBS[js] = new Promise((ok, mal) => {
    if (css) { const k = document.createElement('link'); k.rel = 'stylesheet'; k.href = css; document.head.appendChild(k); }
    const sc = document.createElement('script'); sc.src = js; sc.onload = ok;
    sc.onerror = () => { delete LIBS[js]; mal(new Error('no se pudo descargar la librería del 3D')); };
    document.head.appendChild(sc);
  });
}
const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js';
const MAPLIBRE_CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css';
/* Planta del Catastro -> número: «00»/«BJ» bajo = 0, «01» o «+1» = 1, «-1»/«SS»/«ST»/«SM» sótanos, «AT» ático = la última.
   «AL» (altillo) y «EN» (entreplanta) cuentan como la baja. En el desglose (lcons), «+1» es una por encima de la principal */
function numPlanta(p, plantas) {
  if (p == null) return null;
  const t = String(p).trim().toUpperCase();
  if (!t) return null;
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  if (/^(BJ|BA|BX|PB|B|B0|LO|LC|ES|00)$/.test(t)) return 0;
  if (/^(SM|SS|SO|ST|SC|SE|S)\d*$/.test(t)) { const n = t.match(/\d+/); return -(n ? +n[0] : 1); }
  if (/^(AT|AA|ATI|SA|BC|BU|PH|CU)/.test(t)) return plantas ? plantas - 1 : null;
  if (/^(AL|EN|EP|E)$/.test(t)) return 0;  // altillo, entreplanta: dentro de la baja
  const m = t.match(/^\+?(\d+)/); return m ? parseInt(m[1], 10) : null;
}
const ORDINAL = ['baja', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima'];
const nombrePlanta = n => n >= 0 ? ORDINAL[n] || `${n}.ª` : n === -1 ? 'del sótano' : `del sótano ${-n}`;
/* Las plantas que ocupa lo que se subasta. La principal, la de su fila en la parcela (la misma que su
   dirección, «Pl:01»); el desglose del Catastro dice si ocupa más (dúplex, trastero en el sótano), pero
   a veces numera desde la planta del propio inmueble: entonces se cuenta desde la principal.
   «Sin división horizontal» = todo el edificio. */
function plantasDe(l) {
  const cat = l.catastro || {}, car = cat.rc?.slice(14, 18), maxS = cat.edificio_plantas || 0;
  const fila = (cat.parcela || []).find(u => u.car === car);
  let base = numPlanta(fila?.planta, maxS);
  if (base == null) { const m = /\bPl:\s*([^\s]+)/.exec(cat.ldt || ''); if (m) base = numPlanta(m[1], maxS); }
  const lc = (cat.lcons || []).filter(x => !/COMUNES/i.test(x.uso || '') && x.planta != null && String(x.planta).trim())
    .map(x => String(x.planta).trim().toUpperCase()).filter(t => !/^(AL|EN|EP|E)$/.test(t));  // altillo/entreplanta: no es otra planta
  // «+1» en el desglose: una por encima de la principal… salvo que el Catastro numere así todo el edificio (fila «+1»)
  const conMas = /^\+/.test(String(fila?.planta || '').trim());
  const abs = lc.filter(t => conMas || !t.startsWith('+')).map(t => numPlanta(t, maxS)).filter(n => n != null);
  const rel = conMas ? [] : lc.filter(t => /^\+\d+$/.test(t)).map(t => +t.slice(1));
  const desglose = abs.length ? [...abs, ...rel.map(r => Math.min(...abs) + r)] : base != null ? [base, ...rel.map(r => base + r)] : [];
  let nums;
  if (base == null || desglose.includes(base)) nums = desglose;
  else { const m0 = Math.min(...abs); nums = [base, ...abs.map(n => base + n - m0), ...rel.map(r => base + r)]; }
  nums = [...new Set(nums)].sort((a, b) => a - b);
  const todo = /sin divisi[oó]n horizontal/i.test(cat.tipo_finca || '') || (cat.parcela || []).length === 1 && !nums.length;
  return { nums, textos: nums.map(nombrePlanta), todo };
}
/* ¿Puede dibujar en 3D? Se mira una sola vez y el contexto de prueba se suelta (el navegador sólo deja unos pocos) */
let hayWebgl;
const webgl = () => {
  if (hayWebgl !== undefined) return hayWebgl;
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
    hayWebgl = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { hayWebgl = false; }
  return hayWebgl;
};
async function ver3D(l, pl) {
  const caja = $('#v3d');
  if (!caja) return;
  caja.innerHTML = '<p class="nota-peq">Cargando el edificio…</p>';
  try {
    if (!webgl()) throw new Error('este navegador no puede dibujar en 3D');
    const [partes] = await Promise.all([
      fetch(`datos/edificios/${encodeURIComponent(l.catastro.edificio)}.json`, { cache: 'no-cache' }).then(r => r, () => { throw new Error('no hay conexión'); }).then(r => { if (!r.ok) throw new Error(r.status === 404 ? 'falta el volumen del edificio' : 'el servidor no ha contestado bien'); return r.json().catch(() => { throw new Error('los datos del edificio están dañados'); }); }),
      cargarLib(MAPLIBRE, MAPLIBRE_CSS)]);
    if ($('#v3d') !== caja) return;  // se cerró la ficha mientras cargaba
    if (!Array.isArray(partes) || !partes.length || !partes.every(p => Array.isArray(p?.a) && p.a.length > 2)) throw new Error('los datos del edificio están dañados');
    const feats = [];
    let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
    for (const p of partes) {
      for (const [x, y] of p.a) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const geom = { type: 'Polygon', coordinates: [p.a, ...(p.h || [])] };
      // una losa por planta (3 m), con una raya entre plantas para poder contarlas
      for (let f = 0; f < Math.max(p.s, 1) && feats.length < 8000; f++)
        feats.push({ type: 'Feature', geometry: geom, properties: { base: p.s ? f * 3 : 0, alto: p.s ? f * 3 + 2.75 : 0.4, mia: p.s > 0 ? pl.todo || pl.nums.includes(f) : pl.todo } });
    }
    caja.innerHTML = '<div class="m3d-caja"><div id="m3d" class="m3d" role="img" aria-label="Volumen del edificio en 3D"></div><p class="m3d-cargando">Dibujando el edificio…</p></div>';
    const fondo = [{ id: 'fondo', type: 'background', paint: { 'background-color': '#1a0f1f' } }];
    const v = vista3d = new maplibregl.Map({
      container: 'm3d', pitch: 58, bearing: -25, attributionControl: { compact: true },
      // en el móvil, un dedo desplaza la ficha y dos mueven el 3D (si no, la ficha no se puede bajar)
      cooperativeGestures: matchMedia('(pointer: coarse)').matches,
      locale: { 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'NavigationControl.ResetBearing': 'Volver al norte',
        'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar',
        'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el edificio', 'AttributionControl.ToggleAttribution': 'Fuentes' },
      bounds: [[x0, y0], [x1, y1]], fitBoundsOptions: { padding: 50, maxZoom: 19.5 },
      style: { version: 8,
        sources: { ed: { type: 'geojson', data: { type: 'FeatureCollection', features: feats } },
          ...(enCasa ? { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap' } } : {}) },
        layers: [...fondo, ...(enCasa ? [{ id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-opacity': 0.8, 'raster-saturation': -0.7 } }] : []),
          { id: 'ed', type: 'fill-extrusion', source: 'ed', filter: ['!', ['get', 'mia']], paint: {
            'fill-extrusion-color': '#b9a6d6', 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'alto'],
            'fill-extrusion-opacity': feats.some(f => f.properties.mia) ? 0.16 : 0.9 } },
          { id: 'ed-mia', type: 'fill-extrusion', source: 'ed', filter: ['get', 'mia'], paint: {
            'fill-extrusion-color': '#f4c26b', 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'alto'], 'fill-extrusion-opacity': 0.97 } }] },
    });
    const quitarAviso = () => caja.querySelector('.m3d-cargando')?.remove();
    v.on('sourcedata', e => { if (e.sourceId === 'ed' && e.isSourceLoaded) v.once('render', quitarAviso); });
    setTimeout(quitarAviso, 20000);
    v.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    v.on('error', e => console.warn('3D:', e?.error?.message || e));
  } catch (e) {
    if ($('#v3d') === caja) caja.innerHTML = `<p class="nota-peq">No se pudo mostrar el 3D: ${esc(e.message)}.</p><button class="boton" id="b-3d">Volver a intentarlo</button>`;
    $('#b-3d')?.addEventListener('click', () => ver3D(l, pl));
  }
}
function cerrarFicha() {
  const f = $('#ficha');
  quitarMiniMapa();
  if (f.classList.contains('on')) { f.classList.remove('on'); f.innerHTML = ''; document.body.style.overflow = ''; pintarLista(true); }
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(d => { iniciarEstado(d); arrancar(); });
else { iniciarEstado(hot?.data ?? null); arrancar(); }
}
