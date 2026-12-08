# Änderungsprotokoll

## 1.5.2 — Charakter-Such-Hotfix

- Die Profilsuche löst den ausgewählten Server jetzt über die offizielle AION-2-Serverliste auf und übergibt die Server-ID direkt.
- Weitere Suchseiten werden berücksichtigt, wenn der exakte Charaktername nicht sofort unter den ersten Treffern erscheint.
- Behebt unter anderem den Abruf von Asmo auf Tiamat (EU).

## 1.5.1 — Dimensionsüberfall-Logo freigestellt

- Das Dimensionsüberfall-Logo hat jetzt einen transparenten Hintergrund und bleibt auf der Stream-Deck-Taste klar erkennbar.
- Ein kleiner visueller Hotfix; Charakterprofile, Timer und Einstellungen bleiben unverändert.

## 1.5.0 — Profilbild auf der Charaktertaste

- Die Charaktertaste zeigt beim Laden weiterhin zuerst Kampfkraft, Item-Level, Änderungen, Server, Verbindungsstatus und Abrufzeit.
- Ein Tastendruck wechselt zum aktuellen öffentlichen Profilbild des ausgewählten Charakters. Erneutes Drücken zeigt wieder die Werte.
- Jeder Tastendruck aktualisiert weiterhin die Charakterwerte. Das Profilbild wird bei Bedarf geladen und für 30 Minuten im Arbeitsspeicher zwischengespeichert.
- Fehlt ein Profilbild oder kann es nicht geladen werden, zeigt die Taste einen passenden Hinweis. Es wird kein Bild dauerhaft in den Einstellungen gespeichert.

## 1.4.0 — Abyss-Korridor-Zeitplan

- Neue Taste mit Countdown zum nächsten geplanten Artefaktkampf (Donnerstag und Samstag, 21:00 Uhr in der gewählten Serverregion).
- Korridorzugang, Artefaktbesitz und Gewinner werden nicht geraten oder aus ungeprüften Community-Meldungen übernommen. Nach dem Kampf verweist die Taste auf die Prüfung im Spiel.
- Neue Regionseinstellung für den Zeitplan und Zeitzonenwechsel.

## 1.3.0 — Klarere Profilmeldungen und neue Charakteranzeige

- Feste Zeilen für Kampfkraft und Item-Level mit Änderungswerten. Server, Status und Abrufzeit stehen in einer eigenen Fußzeile.
- Das Einstellungsfenster unterscheidet fehlende oder mehrdeutige Profile, Anfragelimits, Verbindungsprobleme sowie Fehler des Profildienstes und zeigt passende nächste Schritte.
- Gespeicherte Werte bleiben bei einem fehlgeschlagenen Abruf sichtbar. Der Zeitstempel wird nur mit tatsächlich abgerufenen Werten aktualisiert.
- Statusmeldungen werden der geöffneten Charaktertaste zugeordnet, auch wenn mehrere Profile gleichzeitig aktualisiert werden.

## 1.2.0 — Klarere Anzeigen

- Neue Charaktertaste mit größeren Zahlen und getrennten Zeilen für Kampfkraft und Item-Level. Charakterdaten, Änderungen, Status und letzte Aktualisierung bleiben sichtbar.
- Größere Countdowns und ein einheitlicher Aufbau für Shugo-Festival und Dimensionsüberfall. Eventname, Icon, Region und Vorwarnung bleiben sichtbar.
- Unterschiedliche Icons in der Aktionsliste und neu gruppierte Einstellungen für alle Tasten.
- Tasten und Einstellungen aus 1.1.0 werden übernommen.
## 1.1.0 — Dimensionsüberfall

- Neue Aktion zum nächsten geplanten Dimensionsüberfall zur Minute 30, mit Überfall-Icon und Anzeige des Beitrittsfensters.
- Region, visuelle Vorwarnung, Zusatzton, Klangstil und Lautstärke lassen sich für die neue Taste unabhängig einstellen.
- Neue Plugin-Kennung. Beim Wechsel von 1.0 oder älter müssen vorhandene Tasten einmal neu angelegt und konfiguriert werden.


## 1.0.0.0 — Update-Hinweis

- Beide Einstellungsfenster vergleichen die installierte Version mit dem neuesten öffentlichen GitHub-Release.
- Bei einer neueren Version erscheint ein Download-Link zur Release-Seite; andernfalls wird „aktuelle Version“ angezeigt.
- Das Prüfergebnis wird bis zu 30 Minuten lokal zwischengespeichert. Bei fehlender Verbindung bleiben die Einstellungen nutzbar und ein Link zu GitHub-Releases wird angezeigt.
- Für die Versionsprüfung werden keine Charakter- oder Kontodaten übertragen.

### Aktualisieren

1. [AION-2-Stats-1.0.0.0.streamDeckPlugin herunterladen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v1.0.0.0/AION-2-Stats-1.0.0.0.streamDeckPlugin) und doppelklicken.
2. Das Einstellungsfenster einer Charakter- oder Shugo-Taste zeigt künftig an, wenn ein neueres Release verfügbar ist.

## 0.2.9.0 — Verbindungsstatus und Offline-Werte

- Bei erfolgreicher Abfrage zeigt die Charaktertaste „ONLINE“ mit Aktualisierungszeit.
- Bei API- oder Verbindungsfehlern bleiben die letzten gespeicherten Charakterwerte auf der Taste sichtbar und werden mit „OFFLINE“ sowie „ALT“ markiert.
- Beim erneuten Laden wird der Status „PRÜFE“ angezeigt; erfolgreiche Aktualisierungen schalten ihn zurück auf „ONLINE“.
- GitHub-Quellordner in `AION-2-Stats.sdPlugin` umbenannt; die Stream-Deck-Kennung bleibt unverändert.

### Aktualisieren

1. [AION-2-Stats-0.2.9.0.streamDeckPlugin herunterladen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v0.2.9.0/AION-2-Stats-0.2.9.0.streamDeckPlugin) und doppelklicken.
2. Bei einem Ausfall bleiben die letzten bekannten Werte erhalten. Sobald eine Abfrage wieder gelingt, wechselt die Taste zurück zu „ONLINE“.

## 0.2.8.0 — Verlauf bleibt gespeichert

- Der letzte Combat-Power- und Item-Level-Stand sowie die Aktualisierungszeit bleiben je Charaktertaste auch nach einem Neustart von Stream Deck erhalten.
- README ergänzt um den Link zur [BBAION-Website](https://bbaion.nightclubcity.de/).

### Aktualisieren

1. [AION-2-Stats-0.2.8.0.streamDeckPlugin herunterladen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v0.2.8.0/AION-2-Stats-0.2.8.0.streamDeckPlugin) und doppelklicken.
2. Die Änderungspfeile vergleichen Werte weiterhin mit dem zuletzt erfolgreich gespeicherten Stand.

## 0.2.7.0 — Charakterverlauf und Shugo-Erinnerungen

- Combat-Power- und Item-Level-Änderungen erscheinen mit Richtungspfeil, Farbe und Differenz zur letzten erfolgreichen Aktualisierung. Der Verlauf bleibt pro Taste auch nach einem Stream-Deck-Neustart gespeichert.
- Die Uhrzeit der letzten Aktualisierung ist auf der Charaktertaste und im Einstellungsbereich sichtbar.
- Shugo-Erinnerungen bieten einen zweiten, optionalen Signalzeitpunkt sowie drei Klangstile und einstellbare Lautstärke.
- Bei Profil-, Server-, Verbindungs- und AION-2-Dienstfehlern gibt es konkrete Hinweise auf der Taste und im Einstellungsbereich.

### Aktualisieren

1. [AION-2-Stats-0.2.7.0.streamDeckPlugin herunterladen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v0.2.7.0/AION-2-Stats-0.2.7.0.streamDeckPlugin) und doppelklicken.
2. Auf der Shugo-Taste können zweiter Hinweiszeitpunkt, Klangstil und Lautstärke angepasst werden.

Vorhandene Charakter- und Regions-Einstellungen bleiben erhalten.

## 0.2.6.0 — Akustischer Shugo-Hinweis

- Zu Beginn der gewählten Shugo-Vorwarnung ertönt einmalig ein leiser Signalton.
- Der Signalton kann pro Stream-Deck-Taste in den Einstellungen deaktiviert werden.
- Bestehende Shugo-Tasten übernehmen den Signalton standardmäßig; Region und Vorwarnzeit bleiben gespeichert.

### Aktualisieren

1. Die Datei [AION-2-Stats-0.2.6.0.streamDeckPlugin](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v0.2.6.0/AION-2-Stats-0.2.6.0.streamDeckPlugin) herunterladen.
2. Datei doppelklicken und die Aktualisierung in Stream Deck bestätigen.
3. Auf der Shugo-Taste lässt sich der Signalton im Einstellungsbereich ausschalten.

Vorhandene Charakter-, Regions- und Vorwarneinstellungen bleiben beim Aktualisieren erhalten.

## 0.2.5.0 — Shugo-Timer erweitert

- Einstellbare visuelle Vorwarnung pro Stream-Deck-Taste: aus, 1, 3, 5 oder 10 Minuten vor dem nächsten Shugo-Festival.
- Während der Vorwarnung werden Countdown und Status farblich hervorgehoben.
- Das Shugo-Logo blinkt weiterhin automatisch in den letzten 30 Sekunden vor dem Start.
- Während des dreiminütigen Anmeldefensters zählt der Timer die verbleibende Anmeldezeit herunter.
- Die ausgewählte Region und Vorwarnung werden je Taste gespeichert.

### Aktualisieren

1. Die Datei [AION-2-Stats-0.2.5.0.streamDeckPlugin](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v0.2.5.0/AION-2-Stats-0.2.5.0.streamDeckPlugin) herunterladen.
2. Datei doppelklicken und die Aktualisierung in Stream Deck bestätigen.
3. Eine vorhandene Shugo-Taste auswählen und Region sowie Vorwarnung im Einstellungsbereich festlegen.

Vorhandene Charaktereinstellungen bleiben beim Aktualisieren erhalten. Die Shugo-Vorwarnung ist standardmäßig auf 5 Minuten eingestellt; sie lässt sich jederzeit auf „Aus“ stellen.

