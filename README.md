# AION 2 Stats für Elgato Stream Deck

<img src="assets/brand/plugin-logo.png" alt="Logo von AION 2 Stats" width="76">

![AION 2 Stats Banner](assets/brand/plugin-banner.png)

[**Version 1.2.0 herunterladen**](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v1.2.0/AION-2-Stats-1.2.0.streamDeckPlugin) · [Änderungen](CHANGELOG.md) · [Alle Versionen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases) · [BBAION](https://bbaion.nightclubcity.de/)

## Was die Tasten anzeigen

| Taste | Anzeige |
| --- | --- |
| **AION 2 CP & Gearscore** | Kampfkraft, Item-Level, Änderungen gegenüber der letzten Abfrage, Charaktername, Klasse, Level, Server, Verbindungsstatus und Uhrzeit der letzten erfolgreichen Aktualisierung. |
| **Nächstes Shugo-Festival** | Countdown bis zur vollen Stunde und verbleibende Anmeldezeit. |
| **Nächster Dimensionsüberfall** | Countdown bis zum regulären Termin zur Minute 30 und Dauer des geplanten Beitrittsfensters. |

Die Eventtasten haben getrennte Einstellungen für Region, Vorwarnung, Zusatzton, Klangstil und Lautstärke. In den letzten 30 Sekunden blinkt das jeweilige Icon. Das reguläre Anmelde- bzw. Beitrittsfenster dauert drei Minuten. Beim Dimensionsüberfall sind Signaltöne zunächst ausgeschaltet.

Seit Version 1.2.0 haben alle drei Tasten einen einheitlichen Aufbau. Werte und Countdown fallen größer aus. Die Listenicons unterscheiden die Aktionen bereits in der Stream-Deck-App.

## Installation

1. Stream Deck 7.1 oder neuer unter Windows oder macOS öffnen.
2. Die Datei `AION-2-Stats-1.2.0.streamDeckPlugin` herunterladen und doppelklicken.
3. Die gewünschten Aktionen aus **AION 2 Stats** auf freie Tasten ziehen.
4. Für die Charaktertaste den Charakternamen und die Region auswählen. Wenn der Name mehrfach vorkommt, zusätzlich den Server eintragen. Die Taste aktualisiert sich standardmäßig alle fünf Minuten. Ein Tastendruck lädt die Werte sofort neu.

**Upgrade von 1.0 oder älter:** Ab 1.1.0 installiert Stream Deck die Erweiterung unter einer neuen Kennung. Ziehe deine Charakter- und Shugo-Aktionen aus dem neu installierten Plugin erneut auf die Tasten und übertrage ihre Einstellungen. Anschließend kannst du den bisherigen Eintrag deinstallieren. [Ältere Versionen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases) bleiben verfügbar.

Beim Update von 1.1.0 genügt der Doppelklick auf die neue Installationsdatei. Die Kennung und die Einstellungen bleiben gleich.

## Daten und Zeitplan

Das Plugin liest öffentliche Profile von AION 2. Gearscore entspricht dem offiziellen Profilfeld **Item Level**. Jede Taste zeigt den in ihren Einstellungen hinterlegten Charakter. Bei einem Verbindungsfehler bleiben die letzten Werte und deren Aktualisierungszeit sichtbar.

Die Eventtasten verwenden den regulären stündlichen Zeitplan. Wartung, Sonderereignisse und Abweichungen im Spiel werden nicht live abgefragt. In den Einstellungen findest du außerdem die installierte Version und den Link zum neuesten Release.

## Aus dem Quellcode bauen

Mit Node.js 24 zuerst `npm ci` und dann `npm run package` ausführen. Die Installationsdatei liegt anschließend im Ordner `release/`.
