# Semnarea YukiTube

Ce trebuie făcut ca YukiTube să nu mai apară ca „editor necunoscut” sau ca aplicație de neîncredere la instalare. Build-ul (`bin/dist`) semnează singur tot ce poate, dar **certificatele și conturile trebuie obținute de tine**: sunt legate de identitatea ta și nu se pot pune în repo.

| Platformă | Ce vede utilizatorul acum | Ce rezolvă |
|---|---|---|
| Windows | SmartScreen: „Windows protected your PC”, „Editor: necunoscut” | Un certificat de semnare a codului (Authenticode) |
| Android | „Instalează aplicații necunoscute”; din 2026–2027, blocarea aplicațiilor de la dezvoltatori neverificați | Verificarea ta ca dezvoltator la Google + aceeași cheie de semnare mereu |
| Linux | Nimic: `pacman -U` și `install.sh` nu afișează avertismente | Opțional: semnătură GPG pe sume de control |

---

## Windows

### 1. Obține un certificat de semnare a codului

Din 2023, cheile acestor certificate stau doar pe un token hardware sau în cloud-ul emitentului, nu într-un fișier. Variante pentru un dezvoltator individual:

- **Certum „Open Source Code Signing”**: cel mai ieftin certificat pentru proiecte open source (pe numele tău, „Open Source Developer, Nume Prenume”), cu cheia în cloud (SimplySign). Cere un act de identitate și repo-ul public.
- **SignPath Foundation**: semnare gratuită pentru proiecte open source. Build-ul trebuie însă să ruleze în GitHub Actions, nu pe calculatorul tău, iar editorul afișat e „SignPath Foundation”.
- **Azure Trusted Signing** (Microsoft, circa 10 $/lună): cel mai simplu de folosit, dar pentru persoane fizice era disponibil doar în SUA și Canada; verifică dacă se poate din România.
- Orice alt certificat OV de la un emitent cunoscut (Sectigo, SSL.com, DigiCert…).

Verifică prețurile și condițiile actuale direct la emitent; se schimbă des.

### 2. Configurează semnarea

Instalează [jsign](https://ebourg.github.io/jsign/) (comanda `jsign` din pachetul distribuției tale, sau `jsign.jar` de pe site-ul lui, cu `JSIGN_JAR=/cale/jsign.jar`). Apoi creează `~/.config/yukitube/sign-windows.conf` (în afara repo-ului, cu `chmod 600`) cu parametrii pentru certificatul tău.

Certificat într-un fișier `.p12`/`.pfx`:

```bash
JSIGN_ARGS=(--storetype PKCS12 --keystore "$HOME/.keys/yukitube.p12" --storepass "$(cat "$HOME/.keys/yukitube.pass")")
```

Token USB sau cloud prin PKCS#11 (de exemplu Certum SimplySign; parametrii exacți pentru fiecare emitent sunt în documentația jsign):

```bash
JSIGN_ARGS=(--storetype PKCS11 --keystore "$HOME/.keys/pkcs11.cfg" --storepass "PIN" --alias "numele-certificatului")
```

Azure Trusted Signing (după `az login`):

```bash
JSIGN_ARGS=(--storetype TRUSTEDSIGNING --keystore weu.codesigning.azure.net
  --storepass "$(az account get-access-token --resource https://codesigning.azure.net --query accessToken -o tsv)"
  --alias "<cont>/<profil-de-certificat>")
TSA_URL=http://timestamp.acs.microsoft.com
```

### 3. Construiește

```bash
YUKITUBE_REQUIRE_SIGNED=1 bin/dist
```

`bin/dist` semnează `YukiTube.exe` (cel din zip și cel din installer), `Uninstall.exe` și installerul `…-setup.exe`. Cu `YUKITUBE_REQUIRE_SIGNED=1`, build-ul se oprește dacă semnarea nu e configurată, ca să nu publici din greșeală o versiune nesemnată. Firefox și Python inclus sunt deja semnate de Mozilla și de Python Software Foundation.

Poți verifica rezultatul pe Windows: click dreapta pe `.exe` → Properties → Digital Signatures.

### Bine de știut

- Un certificat nou nu oprește imediat SmartScreen: Microsoft acordă „reputație” pe măsură ce oamenii descarcă fișiere semnate cu el, de obicei în câteva săptămâni. Din 2024 nici certificatele EV nu mai sar peste această etapă. Ce se schimbă imediat: Windows arată numele tău în loc de „Editor necunoscut”, iar reputația se acumulează pe certificat, nu se pierde la fiecare versiune nouă.
- Poți grăbi lucrurile trimițând installerul la Microsoft (Microsoft Security Intelligence → Submit a file, ca „Software developer”).
- Ce scapă complet de SmartScreen e Microsoft Store (cont gratuit pentru persoane fizice), dar un player YouTube fără reclame poate fi respins pe motiv de politici.

---

## Android

Mesajul „permite instalarea aplicațiilor necunoscute” apare la **orice** APK instalat în afara unui magazin. Nicio semnătură nu-l elimină; doar Google Play l-ar evita, iar Play respinge probabil un player YouTube fără reclame.

Ce contează:

1. **Păstrează aceeași cheie de semnare pentru totdeauna** (`~/.android-keys/yukitube.properties` și keystore-ul lui). Fă copii de rezervă: fără cheie, actualizările nu se mai pot instala peste versiunea veche.
2. **Verificarea dezvoltatorului la Google.** Din 2026, Android certificat de Google (aproape toate telefoanele) blochează instalarea aplicațiilor de la dezvoltatori neînregistrați: întâi în câteva țări (Brazilia, Indonezia, Singapore, Thailanda, din septembrie 2026), apoi peste tot, din 2027. Pentru ca YukiTube să se poată instala în continuare:
   - creează-ți un cont în **Android Developer Console** și verifică-ți identitatea (există și un cont pentru hobby / distribuție limitată);
   - înregistrează pachetul `com.yukitube.app` cu amprenta cheii tale. `android/make-apk` o afișează la fiecare build, pe linia `Signing key SHA-256: …`.
3. **Play Protect** poate afișa „aplicație nerecunoscută” la primele instalări ale unei aplicații noi. Verificarea de la punctul 2 ajută și aici.

O alternativă e **F-Droid** (magazin open source), dar acolo aplicația e construită și semnată de F-Droid, cu cheia lor, dacă nu configurezi build-uri reproductibile.

---

## Linux

`pacman -U` pe un fișier local și `install.sh` nu afișează avertismente de încredere, deci nu e nimic de rezolvat obligatoriu. Opțional, pentru cine vrea să verifice că fișierele vin de la tine:

```bash
YUKITUBE_GPG_KEY=<id-ul cheii tale GPG> bin/dist
```

Comanda adaugă `yukitube-<versiune>-SHA256SUMS.asc` (semnătura sumelor de control), pe care o publici în release lângă `SHA256SUMS`. Pune cheia publică pe profilul GitHub (Settings → SSH and GPG keys). Verificarea se face cu:

```bash
gpg --verify yukitube-<versiune>-SHA256SUMS.asc && sha256sum -c --ignore-missing yukitube-<versiune>-SHA256SUMS
```

Ca YukiTube să apară într-un „magazin” Linux de încredere, următorii pași ar fi un pachet în AUR sau pe Flathub.
