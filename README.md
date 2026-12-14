# Bandify

Zenekarok és szervezők összekapcsolása: statikus frontend + Spring Boot auth backend.

## Projektfelépítés

```text
bandify/
├── web/       # frontend: HTML, CSS, JS, képek
└── backend/   # Spring Boot 4.2 / Java 17 backend (Maven wrapperrel)
```

A régi, függőség nélküli Node backend (`server.js`) törölve lett: a három auth végpontját a Spring változat lefedi.

## Indítás

### Backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Linux/macOS: `./mvnw spring-boot:run`

A szerver a `http://localhost:8080` porton indul. Tesztelés: `.\mvnw.cmd test`.

### Frontend

Nyisd meg a `web/index.html`-t közvetlenül, vagy szolgáld ki statikusan:

```powershell
cd web
python -m http.server 8000
```

Ezután: <http://localhost:8000>.

A frontend az API-t a `web/js/api.js`-ben beállított `http://localhost:8080/api` címen éri el, ezért a backendnek futnia kell.

## API

| Módszer | Útvonal | Leírás |
| --- | --- | --- |
| POST | `/api/auth/register` | Regisztráció, válasz: `{ token, user }` |
| POST | `/api/auth/login` | Bejelentkezés, válasz: `{ token, user }` |
| GET | `/api/auth/me` | Bejelentkezett felhasználó (`Authorization: Bearer <token>`) |

Demo fiókok: `zenekar@demo.hu` és `kereso@demo.hu`, jelszó: `demo1234`.

A backend futási adatai (`backend/data/users.json`, `backend/data/.secret`) első indításkor jönnek létre, és a `.gitignore` miatt nem kerülnek a repository-ba.

## Ismert hiány

A frontend több további végpontot is hív (`/bands`, `/meta`, `/me/favorites`, `/invitations`, profil- és médiavégpontok). Ezek a régi Node backendben sem voltak megvalósítva, jelenleg a Spring backend sem tartalmazza őket.
