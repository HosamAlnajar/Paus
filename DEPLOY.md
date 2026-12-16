# Driftsätta Paus för test på `paus.dagocal.com`

Paus körs som en egen Docker-container på samma VPS som DagoCal. DagoCals Caddy och Cloudflare
står redan framför servern, så Paus får HTTPS och Cloudflares skydd utan att något nytt öppnas.

```
Besökare ──HTTPS──> Cloudflare ──HTTPS (origin-cert)──> Caddy (DagoCal) ──> paus:3000 (container)
                                                              └──────────> app:3000 (DagoCal)
```

## Varför inte Cloudflare Workers/Pages?
Paus använder en SQLite-fil, en händelsebuss i minnet (för realtid mellan telefon och skärm) och en
timer var 30:e sekund. Det kräver en Node-server som kör hela tiden. På Cloudflare skulle det kräva
en omskrivning (D1, Durable Objects, Cron Triggers). Docker på VPS:en fungerar direkt.

## Vad som redan finns
- `dagocal.com` ligger på Cloudflare med SSL-läget **Full (strict)**.
- Origin-certifikatet i `/srv/dagocal/certs/` gäller för `dagocal.com` **och `*.dagocal.com`**, så
  `paus.dagocal.com` täcks redan.
- Caddy släpper bara in Cloudflares IP-adresser (`import common`).

---

## Engångsinställning

### 1. Cloudflare DNS
**dagocal.com → DNS → Add record**
- Type `A`, Name `paus`, IPv4: samma IP som `dagocal.com`, Proxy: **Proxied (orange moln)**.

### 2. Caddy: lägg till subdomänen (i DagoCal-repot)
Lägg till blocket sist i **`DagoCal/deploy/Caddyfile`**:

```caddy
# Paus (test): a separate container on DagoCal's Docker network.
paus.{$DOMAIN} {
	import common
	header -Server
	# No "encode" here: compression can buffer the real-time stream (text/event-stream).
	reverse_proxy paus:3000 {
		header_up X-Forwarded-For {client_ip}
	}
}
```

Committa och pusha DagoCal till `main`. Deploy-workflowen kopierar Caddyfile till servern och kör
`caddy reload`. Tills Paus-containern är igång svarar `paus.dagocal.com` med 502, och DagoCal
påverkas inte.

> Lägg inte bara in ändringen direkt i `/srv/dagocal/Caddyfile` på servern, för nästa
> DagoCal-deploy skriver över filen.

### 3. Servern: mapp och hemligheter
Logga in med administratörskontot (som har `sudo`):

```bash
ssh administrator@<server-ip>
sudo mkdir -p /srv/paus && sudo chown deploy:deploy /srv/paus && sudo chmod 700 /srv/paus
sudo -iu deploy
cd /srv/paus
docker network ls | grep dagocal      # ska visa "dagocal_default"
umask 077
cat > .env <<EOF
DATABASE_URL="file:/data/paus.db"
BETTER_AUTH_URL="https://paus.dagocal.com"
APP_ORIGINS="https://paus.dagocal.com"
TRUSTED_IP_HEADER="x-forwarded-for"
BETTER_AUTH_SECRET="$(openssl rand -base64 36)"
PAUS_SECRET="$(openssl rand -base64 36)"
EOF
ls -l .env                            # -rw------- deploy
```

- Hemligheterna skapas **på servern** och finns bara i `/srv/paus/.env`. Spara en kopia i din
  lösenordshanterare.
- `TRUSTED_IP_HEADER="x-forwarded-for"` är säkert här. Caddy ersätter headern med besökarens
  riktiga IP, som den har fått från Cloudflare, och containern publicerar ingen port.
- Om `docker network ls` visar ett annat namn än `dagocal_default` ändrar du `name:` i
  `deploy/docker-compose.yml`.

---

## Driftsätta (första gången och vid varje uppdatering)
Kör från din Mac, i Paus-mappen, med Docker Desktop igång:

```bash
DEPLOY_HOST=deploy@<server-ip> bash deploy/deploy.sh
```

Skriptet bygger imagen på din Mac (bygget tar för mycket minne för VPS:en) och skickar den över
SSH. Sedan startar det containern. Databasmigreringar körs automatiskt vid start, och databasen
ligger kvar i volymen `paus_paus-data` mellan uppdateringar.

### Testa
1. Öppna **https://paus.dagocal.com** på telefonen och välj *Skapa konto*.
2. Öppna **https://paus.dagocal.com/display** på surfplattan och skriv in koden från
   *Inställningar → Skärmar*.
3. Gör ditt konto till admin:
   ```bash
   ssh deploy@<server-ip> 'cd /srv/paus && docker compose exec paus npm run admin -- grant du@example.com'
   ```
   Öppna sedan `https://paus.dagocal.com/admin`.

### Bra att ha
```bash
ssh deploy@<server-ip>
cd /srv/paus
docker compose ps                     # status (healthy?)
docker compose logs -f --tail 50      # loggar
docker compose restart                # starta om (efter ändring i .env)
docker compose cp paus:/data/paus.db ./paus-backup-$(date +%F).db   # kopia av databasen
```

## Skydda testet (rekommenderas)
Vem som helst som hittar adressen kan skapa ett konto. Appen har ännu ingen CAPTCHA eller
e-postverifiering. Så länge det bara är test är det enklast att sätta **Cloudflare Access** framför
subdomänen. Det är gratis för upp till 50 användare och kräver ingen kodändring:

**Cloudflare → Zero Trust → Access → Applications → Add → Self-hosted**
- Domain: `paus.dagocal.com`
- Policy: *Allow*, Include → *Emails*: dina testares e-postadresser.
- Testarna loggar in med en engångskod som skickas till deras e-post. Därefter fungerar appen som
  vanligt, även realtidsflödet.
- Surfplattan behöver också logga in en gång. Access-sessionen räcker 24 timmar som standard, så
  höj *Session duration* för applikationen (till exempel till 1 månad) så att skärmen inte tappar
  inloggningen.

Före en riktig lansering behövs Turnstile (CAPTCHA) på registreringen. Se `DECISIONS.md`.

## Ta bort testet
```bash
ssh deploy@<server-ip> 'cd /srv/paus && docker compose down -v'   # -v raderar databasen
```
Ta sedan bort `paus`-blocket ur DagoCals Caddyfile och DNS-posten `paus` i Cloudflare.

## Egen domän senare
1. Lägg domänen på Cloudflare, skapa ett origin-certifikat för den och lägg det i `/srv/dagocal/certs/`.
2. Byt `paus.{$DOMAIN}` i Caddyfile mot den nya domänen och peka ut certifikatet med `tls`.
3. Uppdatera `BETTER_AUTH_URL` och `APP_ORIGINS` i `/srv/paus/.env` och kör `docker compose restart`.
