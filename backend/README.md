# Bandify backend – Spring Boot

Minimalista auth API a meglévő frontendhez: regisztráció, bejelentkezés és a bejelentkezett felhasználó lekérése. A régi Node (`server.js`) változat végpontjait lefedi, így azt töröltük.

## Indítás

A `backend` mappából:

```powershell
.\mvnw.cmd spring-boot:run
```

Linux/macOS: `./mvnw spring-boot:run`

A szerver a `http://localhost:8080`-en indul, azon a porton, amit a `web/js/api.js` használ.

Tesztelés:

```powershell
.\mvnw.cmd test
```

## Végpontok

| Módszer | Útvonal | Test | Válasz |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `{ email, password, accountType: "band"\|"organizer", acceptTerms: true }` | `201 { token, user }` |
| POST | `/api/auth/login` | `{ email, password }` | `200 { token, user }` |
| GET | `/api/auth/me` | `Authorization: Bearer <token>` | `200 user` |

Hiba esetén a JSON test: `{ message, error, fieldErrors }`, ugyanabban a formátumban, mint amit a frontend elvár.

## Adatok

- `data/users.json` – felhasználók (jelszó PBKDF2-vel kódolva)
- `data/.secret` – token aláíró kulcs

A `data/` könyvtár első indításkor jön létre, és a repository gyökerében lévő `.gitignore` kizárja. Első indításkor két demo fiók keletkezik: `zenekar@demo.hu` és `kereso@demo.hu`, mindkettő jelszava `demo1234`.

A frontend által hívott többi végpont (`/api/bands`, `/api/meta`, `/api/me/favorites`, `/api/invitations` stb.) nincs implementálva – ezek a régi Node backendben sem voltak jelen.
