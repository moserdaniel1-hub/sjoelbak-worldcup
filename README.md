# Emmentaler Sjoelbak Worldcup 2027 – Turnier-App

Offline-first Web-App (React + Vite + Tailwind CSS) für Resultat-Erfassung, TV-Rangliste, Show-Steuerung
und Worldcup-Wertung. Veranstaltungsort: Käpt'n Holger, Dorfstrasse 29, 3550 Langnau im Emmental.
Alles ist im Setup anpassbar und mandantenfähig (mehrere Turniere).

## Start

```bash
npm install
npm run dev        # Entwicklung (http://localhost:5173, im WLAN über die angezeigte IP)
npm run build      # Produktions-Build nach dist/ (PWA, offline-fähig)
npm run preview    # Build lokal testen
npm run lan        # Build + Mini-Server für den WLAN-Betrieb ohne Internet (Port 8080)
```

## Routen

| Route      | Zweck |
|------------|-------|
| `#/`        | Start-Dashboard: 4 Kacheln, Status (Event, Spieler, Serien, Kasse, Backup, Modus, Show-Automatik), Testlauf |
| `#/admin`   | Resultat-Eingabe, Split-Modus (TV-Vorschau + Admin) oder „Nur Admin“, TV-Kurzwahltasten, Schnellerfassung mit Duplikat-Abgleich |
| `#/tv`      | Kiosk-Vollbild für TV/Beamer (Doppelklick = Vollbild, Cursor blendet aus, Bildschirm bleibt wach) |
| `#/players` | Spieler-Stammdaten, Suche, Kategorie-Filter, Excel (.xlsx) & CSV |
| `#/setup`   | Branding & Termine, Regeln & Kategorien, Medien, Show-Ablauf, Backup/PDF/Sync, Turniere & Testlauf |
| `#/live`    | Handy-Ansicht: Kategorien, Highscores, Worldcup, PDF-Download (`?src=` = öffentlicher JSON-Snapshot) |
| `#/qr`      | QR-Code für die Live-Resultate drucken: A4-Plakat, 4 Tischkarten oder 8 Flyer pro Blatt (Link aus Setup → Sync) |

## Architektur

- `src/lib/store.js` – Zustand in IndexedDB (Fallback localStorage), Sync zwischen Fenstern per BroadcastChannel,
  Undo (30 Schritte), Auto-Backups (alle 3 Min. + Event-Ende, 25 Stände), Mandanten, Testlauf-Sandbox, Online-Publish.
- `src/lib/show.js` – Show-Engine: TV-Zustand wird **deterministisch aus Zeit + Zustand** berechnet. Split-Vorschau und
  TV-Fenster zeigen dadurch immer dasselbe, ohne „Master-Timer“. Kurzwahltasten setzen einen Override; danach startet
  das Intervall neu.
- `src/lib/ranking.js` – Tagesrangliste (beste Serie zählt, Re-Buys), Tie-Breaker (höchstes Brett → früheres Brett →
  zweithöchstes Brett → früher gespielt), Variante A (12,10,8,7,6,5,4,3,2, danach 1 + 1 Bonus Tages-Einzelbrett-Highscore),
  Streichresultat (es zählen nur mit „Event beenden“ abgeschlossene Events, ★ = Event inkl. Bonus), Rekorde 1 Brett / 3 Bretter, regelbasierter „KI-Newsflash“ und Ticker.
- `src/lib/media.js` – Logos/Videos als Blobs in IndexedDB (offline). Fehlende Medien → gebrandete Fallback-Screens.
- Event-Trennung: Serien, Kasse und Tagesrekorde hängen an `eventId`; Spieler-Stammdaten gelten für alle Events.
- Datenschutz: TV und /live zeigen nie Kontaktdaten; ohne Einwilligung erscheint „Spieler #Nr“.

## Design (Broadcast-Look)

- `src/index.css` → Abschnitt „Broadcast-Designsystem“: Glas-Rahmen (`bc-glass`), Glanz-Buttons (`bc-btn bc-gold|red|green|blue|…`),
  Kategorie-Köpfe (`bc-head-*`), Tabellen-Hervorhebung (`bc-row-lead`, `bc-hs`), Flip-Countdown (`flip-*`). Alles reines HTML/CSS –
  Texte bleiben scharf und editierbar.
- Hintergrund: Stadion-/Sjoelbak-Motiv `public/bg/stadium.jpg`, abgedunkelt. In **Setup → Branding** austauschbar
  (eigenes Bild, „Ohne Bild“, Abdunklung in %).
- Kategorie-Farben: Männer Gold, Frauen Rot/Rose, Jugend U16 Cyan (Setup → Regeln & Kategorien).

## Zwei Intros

Setup → Videos & Werbung: **Intro-Video 1** und **Intro-Video 2** hochladen. Mit „Aktives Intro: 1 | 2“ (Admin bei der
TV-Steuerung oder Setup) wird umgeschaltet; das aktive Intro läuft auf der Intro-Taste, im Warm-up-Loop und bei Intervall-Einblendungen.
Für beide abwechselnd: im Show-Ablauf zusätzlich den Block „Intro-Video 2 (fest)“ einfügen.

## Event-Ende

„🏁 Event beenden“ im Admin: Der TV wechselt alle 20 Sekunden zwischen **Tagessieger** (Top 3 + Countdown) und
**Worldcup-Stand** (Top 10 je Kategorie, alle Events einzeln, ★ = inkl. Bonuspunkt, durchgestrichen = Streichresultat).
Im Admin erscheint „📄 PDF herunterladen“; Gäste holen PDF und Live-Ansicht über den QR-Code.

## Betrieb mit iPad + TV

1. **iPad mit USB-C/HDMI-Adapter (erweiterter Bildschirm, Stage Manager):** `#/admin` im Split- oder Admin-Modus,
   „TV-Output in neuem Fenster“ → Fenster auf den externen Bildschirm ziehen.
2. **Nur Spiegelung (AirPlay-Mirroring):** Split-Modus verwenden – die linke Hälfte ist die TV-Ansicht.
   Sauberer: zweites Gerät (Laptop, Fire-TV-Stick-Browser, Mini-PC) öffnet `#/tv`.
3. **Zwei Geräte im selben WLAN:** `npm run lan` auf einem Laptop, iPad öffnet `http://<laptop-ip>:8080`,
   Setup → Sync → „LAN-Server“. TV-Gerät und Gäste-Handys lesen über denselben Laptop.

## Geräte-Sync (iPhone ↔ iPad)
Setup → „Backup, PDF & Sync“ → **Geräte-Sync**:
1. Auf dem Gerät mit dem aktuellen Stand „Geräte-Sync einschalten“ (nutzt das Supabase-Projekt aus dem Live-Online-Sync) → Kopplungscode kopieren.
2. Auf dem zweiten Gerät „Mit anderem Gerät verbinden“ → Code einfügen. Das Gerät übernimmt den Stand (vorher automatisches Backup).

Danach gleichen sich alle Geräte alle 15 Sek. und nach jeder Änderung ab – Einstellungen, Termine, Spieler, Serien, Event-Status und Medien (max. 50 MB pro Datei). Abgleich pro Datensatz (neuere Änderung gewinnt, Löschungen werden mitgeführt), daher können beide Geräte gleichzeitig erfassen. Der Stand liegt **AES-verschlüsselt** unter `live/sync/<id>/` – ohne Kopplungscode unlesbar. Testlauf, Undo und TV-Steuerung bleiben pro Gerät. Falls Supabase das Speichern verweigert, zeigt die App das nötige SQL für die Bucket-Richtlinie an.

## Testlauf

Dashboard → „Testlauf starten“: isolierter Datensatz mit ~48 Schweizer Demo-Spielern (inkl. Namensgleichem und
zwei anonymen Spielern) und Serien für alle bisherigen Events. „Testlauf beenden“ löscht alles wieder – echte Daten
bleiben unberührt.
