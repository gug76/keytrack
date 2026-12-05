# KeyTrack — UI a quattro schede

## Struttura

- **Home:** branding, nome dispositivo e conteggio confermato. Moschettone originale e contatore sono in una View fissa, sorella dello ScrollView con batteria, stato Bluetooth, ultimo aggiornamento e ricarica dati.
- **Dispositivi:** stato radio/connessione, ricerca, risultati reali, connessione/disconnessione, riconnessione e accesso alla diagnostica avanzata completa.
- **Eventi:** storico ricevuto da Laravel, caricamento, ricarica ed errori leggibili. Nessun dato fittizio aggiunto.
- **Impostazioni:** simulatore originale INSERT/REMOVE, interruttore e informazioni/versione app.

Expo Router segue `mobile/AGENTS.md`. Installati solo Router, safe-area-context, screens,
linking e constants necessari al suo funzionamento, con versioni SDK57; Expo/React Native/BLE non aggiornati.
I peer nativi gesture-handler/reanimated/worklets, introdotti automaticamente da npm tramite Router,
sono dichiarati alle versioni SDK57 per evitare le versioni transitive più recenti incompatibili con Expo Core.
React DOM transitivo è vincolato alla stessa versione React 19.2.3 del progetto, senza aggiornare React.
Le schede condividono lo stato in due piccoli provider React. Le funzioni originali `reload` e
`handleEvent` sono state trasferite intatte dal precedente HomeScreen e confrontate con la copia salvata.
Una sola BleSession viene creata nel provider dell'app e passata anche alla diagnostica avanzata.
I moduli in `src/ble/`, API, tipi, simulatore e immagine sono invariati, verificati tramite impronte SHA-256.
AppState/cleanup mantengono le operazioni precedenti: passando in background BLE viene sospeso;
chiudendo la diagnostica viene disconnesso, come prima. Cambiare scheda non ricrea la sessione.
Gli errori originali del server restano nello stato condiviso e sono visibili/esportabili nella diagnostica;
nelle schermate ordinarie viene mostrata soltanto una descrizione comprensibile.

## Verifiche

- `npm run typecheck`, `npm run lint`, `npm test`: superati, 18 test.
- Bundle Android e prebuild Android: superati.
- Gradle `assembleRelease` ARM64: superato; firma APK v2 verificata, stesso certificato di test della versione BLE precedente.
- Bundle nell'APK identico al generato; 10 sorgenti UI/provider della sourcemap corrispondono ai file correnti. BLE, screens e safe area nativi presenti.
- Geometria moschettone/contatore verificata su aree 280×120, 320×180, 360×240, 414×340 e 600×420.
- Contrasto delle principali coppie testo/sfondo: almeno 9.2:1.
- `npx expo-doctor`: 20/21, solo mismatch preesistente Expo 57.0.26 rispetto a 57.0.28 raccomandato.
- Nessun dispositivo ADB o AVD disponibile durante questo task: rendering/interazioni native restano da verificare sul telefono.
- Nessuna build EAS cloud avviata.

## File UI e navigazione

`App.tsx`, `index.ts`, `app.json`, `package.json`, `package-lock.json`, `src/app/`,
`src/state/`, `src/ui/`, `HomeScreen.tsx`, `DevicesScreen.tsx`, `EventsScreen.tsx`,
`SettingsScreen.tsx`, `BleDiagnosticsPanel.tsx`, `scripts/android-short-paths.gradle`,
`PRODUCT.md`, `BLE_TESTING.md` e sezioni pertinenti di `../CONTEXT.md`.
La diagnostica ha solo ricevuto la sessione condivisa, safe area/tastiera e il dettaglio server:
le operazioni GATT, profili, buffering e test di trasporto sono quelli già revisionati.

## Build locale Windows

Ninja 1.10 dell'SDK locale non riconosceva un percorso Prefab lungo di Reanimated
e ripeteva la configurazione CMake fino all'errore `manifest 'build.ninja' still dirty`.
Lo script Gradle locale sposta soltanto gli artefatti CMake/Prefab in una directory
temporanea corta; non modifica le librerie né il comportamento dell'app.

Da `mobile/android/`, con Android SDK e Java 17 disponibili:

```powershell
$env:NODE_ENV = 'production'
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --init-script ../scripts/android-short-paths.gradle --no-daemon --no-parallel --max-workers=2 '-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1024m' --console=plain
```

La precedente APK BLE è conservata separatamente in `.expo/apk/keytrack-ble-reference.apk`;
le copie e gli artefatti di build sono ignorati da Git.

## APK consegnate

- Nuova UI: `C:\Users\barpe\Documents\DEV\Progetti\keytracker\mobile\.expo\apk\keytrack-ui-arm64.apk` (42,208,571 byte).
- Riferimento BLE preservato: `C:\Users\barpe\Documents\DEV\Progetti\keytracker\mobile\.expo\apk\keytrack-ble-reference.apk`.
- Nuova APK: ARM64, Android 7+ (minSdk 24, targetSdk 36), package `com.anonymous.mobile`, etichetta `KeyTrack`, bundle incluso; non richiede Metro o Expo Go.
- Firma v2 di test Android Debug, certificato SHA-256 identico alla precedente: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
- Permessi BLE Android 12+ e legacy/Posizione con maxSdk 30 verificati nell'APK.

SHA-256 nuova APK:

```text
009A0D79B445A0C8298E1960ECA8D35D9847A6405B94D11189A371AABB432B05
```

SHA-256 riferimento BLE, invariato:

```text
5C08C070697FFA66C1EFDD51F64AF92F820CE8E4121B4288902E47BBCE2CCA62
```

## Collaudo sul telefono

1. Installare la nuova APK ARM64 su Android 7+; provare gesture navigation e navigazione a tre pulsanti.
2. Verificare le quattro schede e il ritorno Android. Su Home scorrere solo la zona inferiore:
   contatore e moschettone devono restare fermi e separati da branding e menu.
3. Provare font ingranditi e un telefono piccolo. Controllare leggibilità dei nomi lunghi e delle etichette.
4. Senza server: Home mostra un errore comprensibile e conteggio non disponibile; Dispositivi e diagnostica restano accessibili.
   Configurare una URL Laravel raggiungibile per provare dati e simulatore: la `.env.local` corrente è per l'emulatore.
5. Con Laravel disponibile, verificare INSERT/REMOVE da Impostazioni, poi Home ed Eventi:
   il risultato deve apparire solo dopo conferma server; REMOVE a zero e ulteriori invii dopo errore restano bloccati.
6. Collegare TEL0073 da Dispositivi; cambiare scheda e verificare che la sessione resti unica.
   Aprire Diagnostica avanzata e provare tutte le operazioni descritte in `BLE_TESTING.md`.
7. Aprire la tastiera nei campi diagnostici: deve essere possibile scorrere fino ai pulsanti di invio.
   Condividere i log e verificare chiusura/ripresa dell'app. Tornando dal background la riconnessione è manuale.

Questi controlli UI sul telefono e la comunicazione BLE fisica non sono garantiti dai soli test automatici.
