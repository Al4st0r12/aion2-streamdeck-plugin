# AION 2 Stats für Elgato Stream Deck

<img src="assets/brand/plugin-logo.png" alt="Logo von AION 2 Stats" width="76">

![AION 2 Stats Banner](assets/brand/plugin-banner.png)

[**Version 1.5.2 herunterladen**](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases/download/v1.5.2/AION-2-Stats-1.5.2.streamDeckPlugin) · [Änderungen](CHANGELOG.md) · [Alle Versionen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases) · [BBAION](https://bbaion.nightclubcity.de/)

## Was die Tasten anzeigen

| Taste | Anzeige |
| --- | --- |
| **AION 2 CP & Gearscore** | Zuerst Kampfkraft, Item-Level, Änderungen, Charaktername, Klasse, Level, Server, Verbindungsstatus und letzte Aktualisierung. Ein Tastendruck zeigt das öffentliche Profilbild; erneutes Drücken wechselt zurück zu den Werten. |
| **Nächstes Shugo-Festival** | Countdown bis zur vollen Stunde und verbleibende Anmeldezeit. |
| **Nächster Dimensionsüberfall** | Countdown bis zum regulären Termin zur Minute 30 und Dauer des geplanten Beitrittsfensters. |
| **Abyss-Korridor / Artefaktdominanz** | Countdown zum nächsten geplanten Artefaktkampf für die gewählte Serverregion. Der aktuelle Sieg und Korridorzugang werden nicht als Live-Daten angezeigt. |

Die Eventtasten haben getrennte Einstellungen für Region, Vorwarnung, Zusatzton, Klangstil und Lautstärke. In den letzten 30 Sekunden blinkt das jeweilige Icon. Das reguläre Anmelde- bzw. Beitrittsfenster dauert drei Minuten. Beim Dimensionsüberfall sind Signaltöne zunächst ausgeschaltet.

Die Charaktertaste zeigt Kampfkraft und Item-Level in zwei Zeilen. Die Änderungen stehen direkt beim jeweiligen Wert. In der Fußzeile stehen Server, Status und Uhrzeit des letzten erfolgreichen Abrufs. Mit einem Tastendruck wechselst du zum öffentlichen Profilbild des ausgewählten Charakters; ein weiterer Druck zeigt wieder die Werte. Jeder Druck aktualisiert weiterhin die Profildaten. Das Bild wird bei Bedarf geladen und bis zu 30 Minuten im Arbeitsspeicher zwischengespeichert. Es wird nicht in den Stream-Deck-Einstellungen abgelegt.

Die Charakterprofilsuche berücksichtigt jetzt direkt den gewählten Server und lädt weitere Trefferseiten, falls der exakte Name nicht unter den ersten Ergebnissen steht.

## Installation

1. Stream Deck 7.1 oder neuer unter Windows oder macOS öffnen.
2. Die Datei `AION-2-Stats-1.5.2.streamDeckPlugin` herunterladen und doppelklicken.
3. Die gewünschten Aktionen aus **AION 2 Stats** auf freie Tasten ziehen.
4. Für die Charaktertaste den Charakternamen und die Region auswählen. Wenn der Name mehrfach vorkommt, zusätzlich den Server eintragen. Die Taste aktualisiert sich standardmäßig alle fünf Minuten. Ein Tastendruck wechselt zwischen Werte- und Profilbildansicht und fragt die Werte sofort erneut ab.

**Upgrade von 1.0 oder älter:** Ab 1.1.0 installiert Stream Deck die Erweiterung unter einer neuen Kennung. Ziehe deine Charakter- und Shugo-Aktionen aus dem neu installierten Plugin erneut auf die Tasten und übertrage ihre Einstellungen. Anschließend kannst du den bisherigen Eintrag deinstallieren. [Ältere Versionen](https://github.com/Al4st0r12/aion2-streamdeck-plugin/releases) bleiben verfügbar.

Beim Update von 1.1.0 oder neuer genügt der Doppelklick auf die neue Installationsdatei. Die Kennung und die Einstellungen bleiben gleich.

## Daten und Zeitplan

Das Plugin liest öffentliche Profile von AION 2. Gearscore entspricht dem offiziellen Profilfeld **Item Level**. Jede Taste zeigt den in ihren Einstellungen hinterlegten Charakter. Das Profilbild wird beim Wechsel zur Bildansicht vom öffentlichen Profilbilddienst geladen; fehlende Bilder werden als solche angezeigt. Wenn der Abruf fehlschlägt, bleiben die letzten gespeicherten Werte und deren Abrufzeit sichtbar. Das Einstellungsfenster nennt die Ursache und den nächsten Schritt, etwa bei einem fehlenden Profil, einem Anfragelimit oder einer Verbindungsstörung.

Die Shugo- und Dimensionsüberfall-Tasten verwenden den regulären stündlichen Zeitplan. Wartung, Sonderereignisse und Abweichungen im Spiel werden nicht live abgefragt. Die neue Abyss-Taste zählt nach dem derzeit öffentlich dokumentierten Global-Zeitplan zum nächsten Artefaktkampf am Donnerstag oder Samstag um 21:00 Uhr in der gewählten Serverregion. Auch dieser Zeitplan wird nicht live aktualisiert und kann sich durch spätere Spielupdates ändern.

NCSoft veröffentlicht keine offiziellen Live-Ergebnisse pro Server für den Artefaktkampf. Daher zeigt das Plugin weder die siegreiche Fraktion noch den aktuellen Artefaktbesitz oder Korridorzugang an und übernimmt keine ungeprüften Community-Meldungen. Prüfe den tatsächlichen Korridorzugang nach dem Kampf direkt im Spiel. In den Einstellungen findest du außerdem die installierte Version und den Link zum neuesten Release.

## Aus dem Quellcode bauen

Mit Node.js 24 zuerst `npm ci` und dann `npm run package` ausführen. Die Installationsdatei liegt anschließend im Ordner `release/`.
