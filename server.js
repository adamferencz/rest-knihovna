// Ukázkové REST API: knihovna.
// Spuštění: node server.js  → http://localhost:3456
// Žádné knihovny, jen Node.js, ať je vidět, co se v requestu opravdu děje.

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3456;

// ---------------------------------------------------------------------------
// "Databáze": obyčejné pole v paměti. Po restartu serveru se vrátí do výchozího stavu.
// ---------------------------------------------------------------------------
let knihy = [
  { id: 1, nazev: 'R.U.R.', autor: 'Karel Čapek', rok: 1920 },
  { id: 2, nazev: 'Bílá nemoc', autor: 'Karel Čapek', rok: 1937 },
  { id: 3, nazev: 'Babička', autor: 'Božena Němcová', rok: 1855 },
];
let dalsiId = 4;

// ---------------------------------------------------------------------------
// Přihlášení: kdo jsem, pozná server z hlavičky  Authorization: Bearer <token>
// (skutečná aplikace by tu ověřovala třeba token z Firebase)
// ---------------------------------------------------------------------------
const UZIVATELE = {
  'token-ucitel': { jmeno: 'učitel', role: 'admin' },
  'token-student': { jmeno: 'student', role: 'ctenar' },
};

function kdoJsem(req) {
  const hlavicka = req.headers['authorization'] || '';   // "Bearer token-ucitel"
  const token = hlavicka.replace('Bearer ', '');
  return UZIVATELE[token] || null;                       // null = nepřihlášený
}

// ---------------------------------------------------------------------------
// Pomocné funkce
// ---------------------------------------------------------------------------

// Odešle odpověď: stavový kód + JSON v těle
function odpovez(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(data === undefined ? '' : JSON.stringify(data, null, 2));
}

// Přečte tělo requestu a převede ho z JSONu na objekt
function prectiTelo(req) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.on('data', (kus) => (text += kus));
    req.on('end', () => {
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch { reject(new Error('Tělo není platný JSON')); }
    });
  });
}

// Kontrola dat knihy. Vrátí text chyby, nebo null, když je vše v pořádku.
function zkontroluj(kniha, vsechnaPovinna) {
  if (vsechnaPovinna || 'nazev' in kniha) {
    if (typeof kniha.nazev !== 'string' || !kniha.nazev.trim()) return 'Chybí název knihy';
  }
  if (vsechnaPovinna || 'autor' in kniha) {
    if (typeof kniha.autor !== 'string' || !kniha.autor.trim()) return 'Chybí autor';
  }
  if ('rok' in kniha && !Number.isInteger(kniha.rok)) return 'Rok musí být celé číslo';
  return null;
}

// ---------------------------------------------------------------------------
// ROUTY = co server udělá pro kombinaci METODA + ADRESA
// ---------------------------------------------------------------------------
async function api(req, res, url) {
  const casti = url.pathname.split('/').filter(Boolean); // "/api/knihy/2" → ["api","knihy","2"]
  const id = casti[2] ? Number(casti[2]) : null;
  const metoda = req.method;

  // GET /api/knihy            → seznam knih
  // GET /api/knihy?autor=Čapek → jen knihy autora (parametr za otazníkem)
  if (metoda === 'GET' && id === null) {
    const autor = url.searchParams.get('autor');
    const vysledek = autor
      ? knihy.filter((k) => k.autor.toLowerCase().includes(autor.toLowerCase()))
      : knihy;
    return odpovez(res, 200, vysledek);
  }

  // GET /api/knihy/2 → jedna kniha
  if (metoda === 'GET') {
    const kniha = knihy.find((k) => k.id === id);
    if (!kniha) return odpovez(res, 404, { chyba: `Kniha ${id} neexistuje` });
    return odpovez(res, 200, kniha);
  }

  // POST /api/knihy  + tělo {"nazev": "...", "autor": "...", "rok": 1920} → nová kniha
  if (metoda === 'POST' && id === null) {
    const data = await prectiTelo(req);
    const chyba = zkontroluj(data, true);
    if (chyba) return odpovez(res, 400, { chyba });
    const nova = { id: dalsiId++, nazev: data.nazev, autor: data.autor, rok: data.rok ?? null };
    knihy.push(nova);
    return odpovez(res, 201, nova); // 201 Created + vytvořená kniha i s id
  }

  // PATCH /api/knihy/2  + tělo {"rok": 1938} → změní jen poslané položky
  if (metoda === 'PATCH' && id !== null) {
    const kniha = knihy.find((k) => k.id === id);
    if (!kniha) return odpovez(res, 404, { chyba: `Kniha ${id} neexistuje` });
    const data = await prectiTelo(req);
    const chyba = zkontroluj(data, false);
    if (chyba) return odpovez(res, 400, { chyba });
    if ('nazev' in data) kniha.nazev = data.nazev;
    if ('autor' in data) kniha.autor = data.autor;
    if ('rok' in data) kniha.rok = data.rok;
    return odpovez(res, 200, kniha);
  }

  // DELETE /api/knihy/2 → smaže knihu; smí jen admin
  if (metoda === 'DELETE' && id !== null) {
    const uzivatel = kdoJsem(req);
    if (!uzivatel) return odpovez(res, 401, { chyba: 'Nejsi přihlášený' });         // nevím, kdo jsi
    if (uzivatel.role !== 'admin') return odpovez(res, 403, { chyba: 'Mazat smí jen učitel' }); // vím, ale nesmíš
    const index = knihy.findIndex((k) => k.id === id);
    if (index === -1) return odpovez(res, 404, { chyba: `Kniha ${id} neexistuje` });
    knihy.splice(index, 1);
    return odpovez(res, 204); // 204 No Content: hotovo, nic nevracím
  }

  // Cokoli jiného (např. PUT nebo POST /api/knihy/2)
  return odpovez(res, 405, { chyba: `${metoda} na ${url.pathname} neumím` });
}

// ---------------------------------------------------------------------------
// Server: každý request projde touhle funkcí
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // Do terminálu vypíšeme každý request i výsledek, ať je vidět, co chodí
  res.on('finish', () => {
    const barva = res.statusCode < 300 ? '\x1b[32m' : res.statusCode < 500 ? '\x1b[33m' : '\x1b[31m';
    console.log(`${req.method.padEnd(6)} ${decodeURIComponent(req.url).padEnd(32)} → ${barva}${res.statusCode}\x1b[0m`);
  });

  try {
    if (url.pathname.startsWith('/api/knihy')) return await api(req, res, url);

    // Všechno ostatní: frontend (statická stránka)
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
    }
    return odpovez(res, 404, { chyba: 'Taková adresa neexistuje' });
  } catch (e) {
    // Neplatný JSON v těle = chyba klienta, jinak spadl server
    if (e.message === 'Tělo není platný JSON') return odpovez(res, 400, { chyba: e.message });
    console.error(e);
    return odpovez(res, 500, { chyba: 'Chyba na serveru' });
  }
});

server.listen(PORT, () => {
  console.log(`Knihovna běží na http://localhost:${PORT}`);
  console.log(`API: http://localhost:${PORT}/api/knihy\n`);
});
