# Naschenweng Werkstatt

Werkstatt-App (PWA) für Kundenaufträge: Fahrzeuge mit Historie, Arbeitszeit mit Stoppuhr, Teile & Lager mit gemerkten Preisen, Fehlercodes, Fotos und Kostenaufstellung.

- Läuft im Browser und lässt sich auf Android und iPhone zum Home-Bildschirm hinzufügen.
- Gemeinsame Daten über Firebase (Authentication + Firestore), Zugangsdaten in `config.js`.
- Zugriff nur für die E-Mail-Adressen in `firestore.rules` (in der Firebase-Konsole unter Firestore → Regeln eintragen).

## Dateien
- `index.html` – Gerüst der Seite
- `style.css` – Aussehen (dunkler Werkstatt-Look) und Druckansicht der Kostenaufstellung
- `config.js` – Firebase-Zugangsdaten und Werkstattname
- `store.js` – Datenschicht (Firebase oder Demo-Modus nur auf dem Gerät)
- `app.js` – die App: Aufträge, Fahrzeuge, Kunden, Lager, Einstellungen, Kostenaufstellung
- `sw.js` – Service Worker für den Offline-Start
