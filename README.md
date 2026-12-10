# Knihovna: ukázka REST API

Minimální aplikace k prezentaci *Jak spolu mluví aplikace: REST API a requesty* (seminář z informatiky).
Čistý Node.js bez knihoven, nic se neinstaluje.

## Stažení a spuštění

Potřebuješ jen [Node.js](https://nodejs.org) (verze 18 nebo novější).

```
git clone https://github.com/adamferencz/rest-knihovna.git
cd rest-knihovna
node server.js
```

Bez Gitu: na GitHubu **Code → Download ZIP**, rozbalit a ve složce spustit `node server.js`.

Pak otevři http://localhost:3456. Data jsou jen v paměti, takže restart serveru je vrátí do výchozího stavu.

## Co kde je

| Soubor | Co ukázat |
| --- | --- |
| `server.js` | **backend**: routy = metoda + adresa (`if (metoda === 'GET' && id === null)`), čtení těla, validace → 400, 404, 201, 204, přihlášení z hlavičky `Authorization` → 401 × 403, výpis requestů do terminálu |
| `public/index.html` | **frontend**: jediná funkce `posli()` volá `fetch` a každý request i odpověď zapíše do logu vpravo. Akce na stránce = GET, POST, PATCH a DELETE |
| `requests.http` | stejné requesty ručně (VS Code + rozšíření REST Client) |

## Endpointy

| Metoda | Cesta | Kdo smí | Tělo | Vrátí |
| --- | --- | --- | --- | --- |
| GET | `/api/knihy?autor=` | kdokoli | — | 200 seznam |
| GET | `/api/knihy/:id` | kdokoli | — | 200 kniha / 404 |
| POST | `/api/knihy` | kdokoli | `{nazev, autor, rok?}` | 201 nová kniha / 400 |
| PATCH | `/api/knihy/:id` | kdokoli | část knihy | 200 / 400 / 404 |
| DELETE | `/api/knihy/:id` | jen učitel (`Bearer token-ucitel`) | — | 204 / 401 / 403 / 404 |

## Průchod v hodině

1. Spustit server a nechat terminál vedle prohlížeče: každý klik = řádek `METODA adresa → kód`.
2. Na stránce přidat knihu, změnit rok a zkusit smazat jako nikdo, student a učitel. Vpravo je vidět celý request i odpověď.
3. F12 → Network: ten samý request, jak ho vidí prohlížeč.
4. V kódu: `posli()` ve frontendu → odpovídající `if` v `server.js`.
5. Úkol: přidej endpoint `GET /api/knihy/nejstarsi`, nebo vlastní přes agenta („přidej do server.js endpoint… a tlačítko do index.html“).
