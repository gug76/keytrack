# Collaudo BLE Android

Questa diagnostica richiede la APK o una Development Build: Expo Go non contiene il modulo BLE.
Nella versione UI a quattro schede, aprire **Dispositivi → Diagnostica avanzata**, anche senza Laravel raggiungibile.
Nessuna connessione fisica è stata verificata durante lo sviluppo.

## Build

Da `mobile/`, con un account Expo/EAS configurato:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Il profilo preview produce una APK interna con bundle incluso, utilizzabile senza Metro.
Il primo avvio di EAS può richiedere login, associazione del progetto e configurazione della firma.
Non sono stati creati progetti cloud né avviate build EAS durante questo task.
Configurare `EXPO_PUBLIC_API_URL` nell'ambiente EAS con la URL Laravel HTTPS completa di `/api`.
Per testare Laravel su LAN HTTP usare `--profile preview-lan` e una URL LAN raggiungibile dal telefono.
La `.env.local` dell'emulatore (`10.0.2.2`) non è adatta al telefono e non viene caricata nel cloud.
Le directory native sono generate e ignorate da Git: EAS le rigenera con i config plugin.
Una APK release **ARM64, Android 7+** è stata generata localmente in
`android/app/build/outputs/apk/release/app-release.apk` (circa 28 MB): build Gradle,
firma v2, inclusione del modulo BLE e del bundle JS verificati. È firmata con la chiave
di debug del progetto generato, per il collaudo interno. Non è stata installata/testata su hardware.
La APK BLE revisionata è conservata separatamente in `.expo/apk/keytrack-ble-reference.apk`;
la nuova APK con quattro schede è descritta in `UI_TESTING.md`.
Questa APK incorpora la `.env.local` corrente dell'emulatore: la diagnostica BLE può essere
provata anche senza Laravel, mentre per provare il conteggio su telefono occorre una nuova build
con la URL Laravel raggiungibile e HTTPS oppure l'abilitazione HTTP LAN descritta sopra.
`react-native-ble-plx` serve per la radio; `expo-dev-client` serve al profilo development;
ESLint/config Expo sono strumenti di verifica, senza effetto sulla logica applicativa.

## Prova del collaboratore

1. Installare la APK e accendere BLE-LINK. Liberarlo da eventuali altre connessioni.
2. Aprire la diagnostica, attivare Bluetooth e concedere i permessi richiesti.
   Android 12+ richiede Dispositivi nelle vicinanze e Posizione precisa per la scansione completa;
   Android 7–11 richiede Posizione. Attivare il servizio Posizione e scegliere l'autorizzazione in foreground.
   In caso di rifiuto permanente usare **Permessi Android**.
3. Avviare **Scansiona 15 s**. Annotare nome, identificativo e RSSI; premere **Connetti**.
4. Controllare servizi e caratteristiche. I default DFRobot `dfb0/dfb1` derivano da
   [BlunoBasicDemo ufficiale](https://github.com/DFRobot/BlunoBasicDemo) e vanno confermati sulla revisione TEL0073.
   Gli UUID sono modificabili a dispositivo disconnesso. Il profilo nRF52832 è predisposto senza UUID inventati.
5. Premere **Notifiche** sulla caratteristica appropriata e inviare dati dalla seriale del prototipo.
   Verificare i log RX in HEX/UTF-8. LF (`0A`) è il delimitatore diagnostico predefinito;
   usare `0D0A` se il test seriale richiede CRLF. Notifiche frammentate vengono ricomposte.
   Un messaggio oltre 4096 byte viene scartato fino al delimitatore; i dati raw restano nei log conservati.
6. Provare **Leggi** solo sulle caratteristiche leggibili. Selezionare **TX** e inviare, ad esempio,
   `48 65 6C 6C 6F 0A` in HEX. Le due modalità di scrittura sono abilitate solo se supportate.
   Invio massimo 512 byte, blocchi da 20: una write senza risposta non garantisce ricezione remota.
7. Spegnere il modulo: osservare la disconnessione; usare **Riconnetti (max 3)**.
   Riattivare le notifiche dopo la riconnessione. Verificare **Ferma / Disconnetti** e la cancellazione di una connessione in corso.
8. Usare **Esporta / Condividi log** e inviare il testo JSON tramite la condivisione Android.
   Includere modello telefono, versione Android, revisione/firmware TEL0073 e passo che fallisce.

Log, profilo e ultimo dispositivo restano in memoria fino alla chiusura dell'app.
La vista mostra gli ultimi 100 log; l'esportazione contiene tutte le voci conservate, entro un limite
di memoria, e indica quante voci precedenti sono state omesse. Esportare subito dopo un problema.
Dettagli oltre 16000 caratteri sono marcati come troncati.
La connessione viene chiusa alla chiusura del pannello o quando l'app va in background
(anche passando a un'app di condivisione); la riconnessione richiede un'azione esplicita.

## Limiti del protocollo

La diagnostica non genera eventi INSERT/REMOVE e non invia payload BLE a Laravel.
Conteggio, storico e simulatore esistenti restano basati sulle conferme Laravel.
Prima dell'integrazione eventi servono formato firmware, identità hardware/server,
sequence_id, regole di validazione/deduplicazione, checksum/ACK e GATT nRF52832 confermati.

## Analisi scansione TEL0073 non visibile

La radio riceve `null` come filtro UUID: nessun filtro per nome, MAC, profilo o DFB0.
Anche i dispositivi senza nome entrano nell'elenco; la diagnostica mostra ID completo e RSSI.
L'elenco ora conserva tutti i dispositivi dell'ultima scansione; i 100 risultati sono soltanto
il primo blocco visualizzato, con **Mostra altri 100 dispositivi** per consultare i successivi.
Non esiste un campo di ricerca per MAC nella diagnostica corrente.

Tre difetti software riprodotti e corretti con test:

- `name` vuoto o composto da spazi mascherava `localName`: ora viene usato il primo nome non vuoto.
- Un advertising successivo senza nome cancellava quello già ricevuto: ora rimane l'ultimo nome valido,
  mentre RSSI e deduplicazione per ID della scansione continuano ad aggiornarsi. Il nome arrivato in ritardo viene anche registrato nei log.
- Una promise di avvio nativo rifiutata lasciava il listener JS di BleManager registrato:
  ora viene rimosso tramite stop prima di restituire l'errore originale, anche se il cleanup fallisce.

Prima passata: TypeScript, lint e 21 test superati (18 precedenti e 3 nuovi). Verifica con clock controllato:
timeout 15 s, cancellazione timer, scansioni ripetute, callback/errori precedenti ignorati,
errore corrente visibile e registrato nei log. Nessuna modifica a Laravel, conteggio, simulatore,
protocollo, GATT, permessi o configurazione Android.

Questi difetti sono confermati nel software; non è confermata la causa dell'assenza del TEL0073
anche cercando il suo identificativo. Nella configurazione precedente il trasporto usava
il default Android `LowPower` e il manifest conteneva `neverForLocation`.
La successiva modifica della scansione completa è descritta sotto; non dimostra da sola
che il TEL0073 sia rilevato sul telefono.

Per distinguere le ipotesi: annotare modello/versione Android e versione/SHA della APK;
disconnettere il modulo da nRF Connect e altre app, tenere KeyTrack in foreground,
eseguire una scansione completa ed esportare subito i log. Confrontare nome, RSSI e advertising
DFB0 con nRF Connect senza una connessione attiva. L'indirizzo riportato `90:E2:02:A0:0A`
contiene cinque gruppi: copiare l'indirizzo completo effettivamente osservato in quella scansione,
senza considerarlo un'identità permanente e senza inventare il byte mancante.

Le APK precedentemente consegnate sono conservate e non rigenerate in questo task:
non contengono queste correzioni dei sorgenti. Nessuna build cloud o modifica firmware.

### Scansione Android completa per il confronto con nRF Connect

- Ricerca manuale di 15 s con `ScanMode.LowLatency`, `ScanCallbackType.AllMatches` e filtro UUID `null`.
  Cleanup in background e tre correzioni approvate conservati; nessun filtro per nome o MAC.
- `neverForLocation: false` nel plugin BLE. Il plugin locale `withCompleteBleScan` rimuove
  anche flag e limiti `maxSdkVersion=30` della posizione rimasti in manifest generati precedentemente:
  il plugin BLE installato aggiunge le dichiarazioni ma non corregge quelle già presenti.
- Android 12+: SCAN/CONNECT più COARSE/FINE insieme durante la ricerca; se viene concessa
  soltanto posizione approssimativa la scansione non parte e mostra il requisito di Posizione precisa.
  La richiesta di posizione aggiuntiva avviene solo per la scansione; connessione/GATT mantengono
  le autorizzazioni precedenti. Nessun accesso GPS o permesso di posizione in background introdotto.
- Traccia prima di deduplicazione/ordinamento: ID esatto del callback, numero progressivo,
  timestamp JS e RSSI. Conservati gli ultimi 200 callback, duplicati compresi, con conteggio degli omessi;
  ultimi 20 visibili in diagnostica, tutti i 200 nel JSON condiviso sotto `scan.trace`.
  La traccia si azzera a ogni nuova scansione e non riempie il registro generale da 300 voci/120000 caratteri.
- Rimossa la selezione dei 100 RSSI migliori dai dati: tutti gli ID dell'ultima scansione
  restano in `scan.devices` del JSON e nell'elenco consultabile a blocchi di 100.
  Non viene trattato alcun indirizzo come identità hardware permanente.

Android documenta il filtraggio di alcuni beacon con `neverForLocation`:
[permessi Bluetooth](https://developer.android.com/develop/connectivity/bluetooth/bt-permissions).
La richiesta congiunta COARSE/FINE su Android 12+ segue le
[regole dei permessi di posizione](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime).
La rimozione del flag elimina questa restrizione configurata nell'app; non garantisce
la ricezione del TEL0073 senza un confronto fisico.

Verifiche: TypeScript, lint, 26 test (inclusi dispositivo debole oltre il centesimo,
1000 callback con traccia limitata, permessi e pulizia del manifest) e introspezione Expo del manifest.
Il manifest atteso contiene SCAN/CONNECT e COARSE/FINE senza `neverForLocation` né limiti SDK
per la posizione. Introspezione senza scrivere file nativi; expo-doctor resta 20/21 per la patch Expo preesistente.

**Serve una nuova APK con prebuild**, perché cambia il manifest e le APK conservate non contengono le modifiche.
Per la successiva build locale: prima `npx expo prebuild --platform android --no-install` da `mobile/`,
poi il comando Gradle ARM64 con `scripts/android-short-paths.gradle` documentato in `UI_TESTING.md`.
Non basta ricompilare il bundle JavaScript o lanciare Gradle sul vecchio manifest.
Nessun prebuild, build locale o cloud avviato nella passata di implementazione. Il successivo tentativo locale è documentato sotto.

Sul TEL0073: liberare le connessioni nRF Connect, concedere Nearby/Posizione precisa e attivare Posizione;
scansionare 15 s in foreground, usare **Mostra altri 100 dispositivi** se necessario e condividere i log.
Confrontare l'ID attualmente pubblicizzato con `scan.trace` e `scan.devices`: una traccia parziale
non prova l'assenza del dispositivo, mentre l'archivio dispositivi comprende tutti gli ID ricevuti nell'ultima scansione.

### Verifica della successiva APK locale: bloccata sul manifest finale

Prebuild e singola compilazione Gradle ARM64 con percorsi CMake corti eseguiti:
`BUILD SUCCESSFUL in 11m 22s`, exit 0. Nessun retry Gradle, nessuna build cloud o upgrade.
Backup completo della directory Android, APK precedenti e patch Git in
`.expo/ble-scan-build-20261012-232651/`; 38 file sorgente/configurazione invariati.

APK prodotta: `C:\Users\barpe\Documents\DEV\Progetti\keytracker\mobile\.expo\apk\keytrack-ble-scan-arm64.apk`,
42,211,755 byte, Android 7+ ARM64, firma v2 valida con lo stesso certificato Android Debug delle precedenti.
Bundle incluso identico al generato (2,281,796 byte), BLE nativo presente nel DEX;
13 sorgenti eseguibili BLE/UI/provider della sourcemap corrispondenti ai file correnti.
`transport.ts` contiene soltanto tipi, eliminati correttamente dal bundle. TypeScript superato.

SHA-256:

```text
FD4730989E78619D67F235B4CB2DB0C8058ECEF77F4AAFE2358AF919292D843D
```

**APK non conforme alla scansione senza neverForLocation.** Il manifest principale rigenerato
non contiene il flag, ma il manifest merger lo ripristina dalla dipendenza
`com.polidea.rxandroidble2:rxandroidble:1.17.2` (anche il manifest BLE-PLX dichiara il flag).
Il dump dell'APK conferma `BLUETOOTH_SCAN` con `usesPermissionFlags=0x10000`.
Permessi SCAN/CONNECT e COARSE/FINE presenti, posizione senza limite SDK;
questo non elimina il problema del flag reintrodotto.

Evidenza: `android/app/build/outputs/logs/manifest-merger-release-report.txt`,
`android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`
e `.expo/ble-scan-build-20261012-232651/apk-manifest-tree.txt`.
Serve il marker di merger `tools:remove="android:usesPermissionFlags"` sulla dichiarazione
SCAN nel config plugin; la sola cancellazione dell'attributo nel manifest principale non basta.
Mi fermo alla diagnosi: nessuna modifica al plugin/logica o ulteriore compilazione effettuata.
I log della build e `verification.json` conservano l'esito; le due APK precedenti mantengono i loro SHA-256.

## File e verifiche

- `src/ble/transport.ts`, `native.ts`, `BleSession.ts`: radio, sessione e lifecycle.
- `src/ble/adapters.ts`, `protocol/bytes.ts`, `protocol/SerialBuffer.ts`: profili e diagnostica seriale.
- `src/screens/BleDiagnosticsPanel.tsx`, `HomeScreen.tsx`: pannello e apertura dalla home.
- `app.json`, `eas.json`, `plugins/withLanApi.js`, `.env.example`: configurazione Android/build/API LAN.
- Scansione Android completa: `plugins/withCompleteBleScan.js`, `src/screens/DevicesScreen.tsx`,
  `tests/ble-native.test.cjs`, `tests/ble-config.test.cjs`; file BLE e diagnostica sopra estesi con permessi/trace/paginazione.
- `package.json`, `package-lock.json`, `eslint.config.js`, `tests/ble.test.cjs`: dipendenze e verifiche.
- `BLE_TESTING.md` e sezioni pertinenti di `../CONTEXT.md`: collaudo, stato e limiti.

Verifiche automatiche: `npm run typecheck`, `npm run lint`, `npm test` (12 test),
`npx expo export --platform android --output-dir .expo/ble-export`, prebuild Android
e compilazione Java nativa BLE superati. `npx expo-doctor`: 20/21; segnala solo Expo
57.0.26 installato rispetto a 57.0.28 raccomandato. Nessun upgrade generale effettuato.
Build locale verificata: da `android/`, SDK Android configurato, eseguito
`./gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon --console=plain`.

## Revisione finale prima della consegna

Esito della revisione statica e automatica: pronta per il primo collaudo, senza verifica fisica BLE.
Corrette condizioni di gara fra background/disconnessione, operazioni durante cleanup e doppia
distruzione; corretto lo stato dopo errori di scan/monitor e protetti gli aggiornamenti UI dopo unmount.
Nel wrapper nativo la lettura iniziale dello stato è attesa esplicitamente e la cancellazione monitor
gestisce i rifiuti delle promise, evitando i percorsi upstream che non li gestiscono.
Modificati `native.ts`, `BleSession.ts`, `BleDiagnosticsPanel.tsx`, `tests/ble.test.cjs`;
aggiunto `tests/ble-native.test.cjs`, aggiornato `CONTEXT.md`. Nessun upgrade o modifica Laravel.

TypeScript, lint e **18 test** superati. APK release ARM64 rigenerata con build incrementale locale
per includere queste correzioni; firma v2 valida, modulo BLE nel DEX, bundle incluso e corrispondente
alla build. Sorgenti eseguibili BLE/UI confrontati con la sourcemap; `transport.ts` contiene solo
tipi/interfacce ed è eliminato dal bundle. Permessi Android finali e `DEBUG=false` verificati.
Il controllo statico non ha rilevato file o pattern riconoscibili di credenziali private;
l'ambiente locale contiene solo `EXPO_PUBLIC_API_URL`. L'APK precedente è sostituita da questa.

SHA-256 APK finale:
`5C08C070697FFA66C1EFDD51F64AF92F820CE8E4121B4288902E47BBCE2CCA62`.

Non bloccanti per il collaudo BLE: patch Expo raccomandata da doctor ancora aperta, URL Laravel
locale per emulatore, profilo/log temporanei e chiusura BLE in background. Restano da verificare
sul telefono installazione/avvio, permessi reali, UUID/proprietà della revisione TEL0073,
scansione/connessione, notifiche, seriale bidirezionale e condivisione Android.
