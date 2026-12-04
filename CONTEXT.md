# KeyTrack — Project Context

## 1. Scopo del progetto

KeyTrack è un sistema hardware/software per il conteggio e la gestione di chiavi o piccoli oggetti collegati a un moschettone intelligente.

Il dispositivo hardware rileva fisicamente l'inserimento e la rimozione delle chiavi.

L'obiettivo software è fornire:
- applicazione mobile;
- backend centrale;
- database;
- successivamente interfaccia web;
- sincronizzazione degli eventi generati dal dispositivo.

Il prodotto deve rimanere semplice, mantenibile e costruito evitando tecnologie non necessarie.

---

## 2. Hardware

Hardware principale:
- Nordic nRF52832;
- Bluetooth Low Energy;
- sensore Hall per rilevare l'apertura;
- sensing induttivo per riconoscere il passaggio della chiave;
- rilevamento direzionale INSERT / REMOVE.

Il firmware non è parte principale di questo repository software.

Il protocollo BLE definitivo non deve essere inventato arbitrariamente dal software team.

Alcuni dettagli presenti nel vecchio prototipo o nella documentazione precedente devono essere considerati placeholder finché non vengono confermati.

---

## 3. Architettura definitiva

Lo stack è VINCOLANTE.

### Backend
- Laravel
- PHP
- REST API
- MySQL
- Eloquent ORM
- migrations Laravel

### Mobile
- React Native
- TypeScript
- Expo
- Development Build
- react-native-ble-plx quando verrà introdotto il BLE reale

### Web
- React
- TypeScript
- Vite

### Architettura logica

Hardware KeyTrack
        |
        | BLE
        v
React Native Mobile
        |
        | HTTPS / REST
        v
Laravel API
        |
        v
MySQL

React Web
        |
        | HTTPS / REST
        v
Laravel API

Laravel deve essere l'unico backend centrale.

---

## 4. Tecnologie che NON devono essere introdotte senza approvazione

Non introdurre:

- Supabase
- Firebase
- Appwrite
- PocketBase
- backend Node
- GraphQL
- Redux
- Zustand
- Redis
- Kafka
- RabbitMQ
- Elasticsearch
- microservizi
- Docker/Kubernetes come requisito dell'app
- ORM lato frontend
- librerie che duplicano funzionalità già disponibili

Una nuova dipendenza può essere aggiunta solo quando risolve un problema concreto e deve essere giustificata.

Preferire sempre strumenti già disponibili nello stack.

---

## 5. Principio di semplicità

Regola principale:

> Non introdurre complessità prima che esista un requisito reale che la renda necessaria.

Esempi:

- usare fetch prima di aggiungere Axios;
- usare React state prima di introdurre global state management;
- usare Laravel standard prima di creare service/repository layer complessi;
- usare REST prima di considerare GraphQL;
- evitare code, websocket e realtime finché non richiesti.

---

## 6. Struttura repository

Il repository principale è organizzato come:

keytrack/
├── backend/
├── mobile/
├── web/
├── prototipo_mobile/
├── CONTEXT.md
└── AGENTS.md

### backend/
Applicazione Laravel.

Responsabilità:
- API;
- autenticazione;
- utenti;
- dispositivi;
- eventi;
- autorizzazione;
- validazione;
- persistenza MySQL.

### mobile/
Applicazione React Native definitiva.

Responsabilità:
- interfaccia mobile;
- associazione al dispositivo;
- BLE;
- ricezione eventi;
- stato dispositivo;
- comunicazione con Laravel;
- eventuale piccola coda persistente locale.

### web/
Applicazione React web.

Verrà sviluppata successivamente rispetto al mobile.

Responsabilità:
- interfaccia web utente;
- visualizzazione dispositivi;
- storico;
- gestione account;
- comunicazione esclusivamente con Laravel.

### prototipo_mobile/
Vecchia bozza.

NON rappresenta l'architettura definitiva.

Può essere consultata esclusivamente come riferimento per:
- UI;
- simulator event;
- asset;
- concetti precedentemente esplorati.

Codice Supabase/Zustand/sync della bozza NON deve essere portato automaticamente nel nuovo progetto.

---

## 7. Modello dati minimo

Il modello iniziale deve rimanere piccolo.

### User
Utente Laravel.

Relazioni:
User hasMany Devices.

### Device
Rappresenta un dispositivo KeyTrack.

Relazioni:
Device belongsTo User.
Device hasMany KeyEvents.

Campi concettuali iniziali:
- id
- user_id
- name
- hardware_id
- battery_level
- current_key_count
- firmware_version
- last_seen_at
- timestamps

### KeyEvent
Evento fisico generato dal KeyTrack.

Relazioni:
KeyEvent belongsTo Device.

Campi concettuali:
- id
- device_id
- sequence_id
- type: INSERT | REMOVE
- resulting_count
- occurred_at
- timestamps

Deve esistere un vincolo di unicità:

(device_id, sequence_id)

per garantire idempotenza.

---

## 8. BLE

Il BLE sarà implementato esclusivamente nel mobile.

Il backend Laravel NON comunica direttamente tramite BLE.

Il BLE definitivo deve prevedere almeno:

- scan;
- identificazione dispositivo;
- connessione;
- service discovery;
- characteristic discovery;
- ricezione notifiche;
- parsing sicuro;
- validazione payload;
- sequence_id;
- deduplicazione;
- gestione disconnessione;
- reconnessione;
- cleanup;
- gestione permessi Android/iOS.

Checksum, ACK, UUID e formato definitivo del payload devono essere concordati con il firmware.

NON riutilizzare automaticamente gli UUID placeholder del prototipo.

---

## 9. Sviluppo senza hardware

Il dispositivo fisico non è sempre disponibile allo sviluppatore principale.

Per questo motivo il mobile deve poter essere sviluppato anche senza KeyTrack fisico.

Deve esistere una modalità simulatore chiaramente separata dal BLE reale.

Il simulatore deve poter generare almeno:
- INSERT;
- REMOVE;
- variazione resulting_count;
- batteria/stato simulabili quando utile.

La modalità simulatore non deve contaminare il codice BLE production.

---

## 10. Testing BLE remoto

Il dispositivo fisico verrà testato anche da un collaboratore remoto.

Quando verrà implementato il BLE reale, prevedere strumenti diagnostici leggibili che permettano di comunicare:

- stato Bluetooth;
- permessi;
- scan;
- device trovati;
- connessione;
- service UUID;
- characteristic UUID;
- payload ricevuti;
- errori;
- eventuali ACK.

L'obiettivo è poter diagnosticare problemi BLE senza accesso fisico diretto al dispositivo.

---

## 11. Persistenza mobile

Laravel/MySQL è la fonte centrale dei dati.

Il mobile può avere persistenza locale solamente quando serve concretamente.

Caso importante:
un evento BLE non deve essere perso se internet è temporaneamente assente.

È quindi accettabile implementare in futuro una piccola coda persistente locale:

BLE event
→ local pending queue
→ Laravel API
→ conferma server
→ rimozione dalla queue

Non creare per ora un complesso sync engine offline-first.

---

## 12. Autenticazione

L'autenticazione definitiva deve essere gestita da Laravel.

Mobile e web useranno lo stesso backend.

Non utilizzare autenticazione Supabase/Firebase.

Il meccanismo preciso di autenticazione Laravel verrà deciso quando verrà implementata quella fase.

---

## 13. Stato attuale del progetto

Il repository contiene backend/, mobile/, web/ e prototipo_mobile/.
Sono presenti modifiche locali non ancora committate.

### Backend
- Laravel installato;
- collegamento MySQL locale funzionante e migrations eseguibili, verificati nel task backend precedente;
- modelli Device e KeyEvent, migrations e relazioni Eloquent implementati;
- Device include anche is_connected; user_id e firmware_version sono nullable;
- hardware_id univoco; eventi limitati a INSERT / REMOVE;
- vincolo univoco (device_id, sequence_id) e cancellazione degli eventi in cascata;
- seeder con utente demo, dispositivo "KeyTrack Demo", batteria 82, conteggio 4 e sei eventi coerenti;
- GET /api/devices e GET /api/devices/{device}/events disponibili senza autenticazione, con API Resources e wrapper data;
- POST /api/devices/{device}/events implementato senza autenticazione: validazione, transazione e lock del dispositivo;
- POST restituisce data.device, data.event e data.duplicate: 201 per nuovo evento, 200 per duplicato identico, 409 per conflitti, 422 per payload non valido;
- conteggio e last_seen_at aggiornati solo con un nuovo evento valido; sequenze obsolete, conteggi incoerenti e REMOVE sotto zero rifiutati;
- php artisan migrate:fresh --seed superato nel task precedente;
- php artisan test superato nel task di collegamento mobile: 10 test, 63 asserzioni;
- verificati inserimento e deduplicazione su MySQL con rollback; verificato anche client fetch reale verso REST/MySQL con INSERT/REMOVE e storico, poi eliminato il dispositivo temporaneo;
- i test Feature usano SQLite in memoria; MySQL resta il database applicativo;
- warning Xdebug nel task precedente: impossibile aprire c:/wamp64/logs/xdebug.log.
- discrepanza preesistente: migration devices modificata con MAC_address obbligatorio, assente da model/seeder e dallo schema MySQL attuale; modifica preservata, fixture dei test adattate.

### Mobile
- React Native + Expo SDK 57 e TypeScript, confermati da package.json;
- TypeScript strict abilitato;
- HomeScreen carica il device demo KT-DEMO-001 e lo storico dai GET Laravel; nome, batteria e conteggio provengono dal server;
- UI mobile organizzata in quattro schede Expo Router: Home, Dispositivi, Eventi, Impostazioni; barra inferiore fissa con safe area e stato selezionato;
- Home mantiene l'asset mobile `background_home.png` originale: moschettone e contatore fissi fuori dallo ScrollView delle informazioni secondarie, posizionamento responsive nel cerchio luminoso;
- Eventi mostra lo storico Laravel reale; Impostazioni ospita il simulatore originale; Dispositivi usa la sola sessione BLE condivisa e apre la diagnostica avanzata completa;
- stato API/conteggio condiviso in KeyTrackProvider: funzioni reload e handleEvent trasferite senza modifiche funzionali; stato BLE in BleProvider con un solo proprietario, cleanup AppState preservato;
- messaggi ordinari server semplificati; dettagli originali conservati nello stato ed esposti/esportati dalla diagnostica avanzata;
- simulatore INSERT/REMOVE con React state: prepara un payload, invia POST e aggiorna UI solo con la conferma Laravel;
- errore o timeout conservano il conteggio confermato; ulteriori invii bloccati fino alla ricarica dei dati, senza coda offline;
- logica simulatore separata in src/simulator/, client fetch in src/api/, configurazione EXPO_PUBLIC_API_URL in src/config/api.ts;
- .env.example documenta la URL base comprensiva di /api; .env.local ignorato da Git configura http://10.0.2.2:8000/api per emulatore Android; su telefono fisico serve la URL LAN del PC;
- tipi Device e KeyEvent in src/types/; nessuna persistenza locale o autenticazione introdotta;
- primo modulo diagnostico BLE Android in src/ble/: trasporto react-native-ble-plx separato da sessione, profili hardware e buffering seriale;
- profilo DFRobot TEL0073 con UUID dfb0/dfb1 documentati dalla famiglia Bluno, configurabili e da verificare sul modulo fisico; profilo nRF52832 predisposto senza UUID o firmware inventati;
- pannello permanente Diagnostica BLE / Assistenza: permessi, scan, RSSI, connessione/disconnessione, riconnessione manuale fino a tre tentativi, discovery GATT, read/notify/write supportate, HEX/UTF-8 e condivisione log JSON;
- BLE non interpreta INSERT/REMOVE e non invia eventi a Laravel finche il protocollo non e confermato; conteggio, REST e simulatore preservati;
- sessione BLE in foreground, cleanup alla chiusura/background; buffer e log limitati in memoria, ultimo dispositivo e configurazione non persistiti;
- EAS configurato con development e preview APK interna, preview-lan opzionale per Laravel HTTP su LAN; istruzioni in mobile/BLE_TESTING.md; nessuna build cloud avviata;
- npx tsc --noEmit superato; npx expo-doctor superato: 21/21 controlli;
- node --test tests/api.test.cjs superato: 6 test su client fetch, conferme, errori e proposte del simulatore;
- bundle Android esportato correttamente con npx expo export in .expo/api-demo-export (directory ignorata da Git);
- telefono Android rilevato tramite ADB; client Expo/app mobile non rilevati per l'utente Android 0, rendering su dispositivo non verificato;
- lint Expo configurato; dipendenze BLE/dev-client e strumenti ESLint/config Expo aggiunti, senza upgrade generali;
- Laravel avviato sulla porta 8000; Metro per questo task sulla porta 8082 (8081 risultava occupata);
- collegamento REST a Laravel/MySQL verificato dal client fetch; rendering e interazioni native restano da verificare;
- verifiche BLE: TypeScript, lint, 12 test Node (6 REST/simulatore e 6 BLE con radio finta), export bundle Android e compilazione Java del modulo BLE superati; expo-doctor 20/21, segnala patch Expo 57.0.26 invece di 57.0.28 raccomandata;
- connessione fisica BLE e interazioni native del pannello non verificate;
- APK release locale ARM64 BLE di riferimento generata con Gradle assembleRelease: build superata, firma v2 verificata, BlePlxPackage e bundle JS inclusi; conservata separatamente in mobile/.expo/apk/keytrack-ble-reference.apk (circa 28 MB);
- revisione finale BLE: corrette sospensioni concorrenti, blocco delle operazioni durante cleanup, distruzione idempotente, stato scan/monitor dopo errori e aggiornamenti UI dopo unmount; wrapper nativo gestisce le promise di stato/cancellazione senza usare i percorsi upstream con rejection non gestite;
- verifiche della revisione: TypeScript, lint e 18 test superati; APK locale rigenerata con build release incrementale, firma v2 e permessi verificati; bundle nell'APK identico al generato e sorgenti eseguibili BLE/UI corrispondenti alla sourcemap; modulo BLE presente nel DEX, DEBUG=false;
- SHA-256 APK dopo revisione: 5C08C070697FFA66C1EFDD51F64AF92F820CE8E4121B4288902E47BBCE2CCA62; controllo statico senza file o pattern riconoscibili di credenziali private; nessuna installazione o connessione fisica BLE verificata;
- modifiche locali presenti in app.json, package.json e package-lock.json.
- UI: TypeScript, lint e 18 test superati; asset e 12 file protetti BLE/API/simulatore/tipi invariati via SHA-256; geometria e contrasto controllati; Router/safe-area/screens/linking/constants aggiunti solo per navigazione richiesta e rispetto delle regole mobile;
- APK UI release locale ARM64 generata in mobile/.expo/apk/keytrack-ui-arm64.apk (42.2 MB): Android 7+, firma v2 valida con lo stesso certificato di test della precedente; BLE, screens, safe area e bundle corrente inclusi; nessuna build cloud o verifica fisica;
- SHA-256 APK UI: 009A0D79B445A0C8298E1960ECA8D35D9847A6405B94D11189A371AABB432B05; problema Ninja/CMake su percorsi Windows lunghi risolto solo spostando gli artefatti temporanei con mobile/scripts/android-short-paths.gradle, senza modificare librerie;
- Analisi scan TEL0073: nessun filtro nome/MAC/servizio; corretti nome vuoto che mascherava localName, perdita del nome su advertising incompleto e listener JS rimasto dopo avvio scan rifiutato; nomi tardivi registrati nei log, scansione completa preservata;
- Verifiche scan: TypeScript, lint e 21 test superati; clock controllato conferma timeout 15 s, cleanup e callback obsolete ignorate. Causa del mancato rilevamento fisico non confermata; APK precedenti preservate e non rigenerate, quindi non includono le correzioni scan successive alla build;
- Scansione Android manuale aggiornata: LowLatency/AllMatches per 15 s, UUID null; neverForLocation rimosso tramite configurazione e plugin che ripulisce manifest esistenti, posizione precisa richiesta solo per scan (COARSE/FINE congiunti su Android 12+), nessun GPS/background location;
- Traccia degli ID prima di deduplicazione/ordinamento: ultimi 200 callback grezzi con conteggio omessi, ultimi 20 in diagnostica; tutti i dispositivi dell'ultima scansione conservati/esportati, limite 100 soltanto per visualizzazione con pulsante successivi;
- Verifiche scansione Android completa: TypeScript, lint, 26 test e introspezione manifest superati; expo-doctor 20/21 per mismatch patch già noto. Serve nuova APK preceduta da prebuild per applicare i permessi; nessuna compilazione avviata e TEL0073 fisico ancora da verificare;
- Build APK scansione completa eseguita una sola volta dopo backup integrale Android/APK e prebuild: Gradle release ARM64 superato in 11m 22s, firma v2 valida (certificato di test invariato), bundle incluso identico al generato, BLE nativo presente, 13 sorgenti eseguibili corrispondenti e 38 file protetti invariati;
- Verifica finale BLOCCATA: manifest principale/prebuild senza neverForLocation, ma il merger reintroduce il flag dalla dipendenza com.polidea.rxandroidble2:rxandroidble:1.17.2; APK compilata BLUETOOTH_SCAN con usesPermissionFlags=0x10000. Nessuna ulteriore compilazione o modifica logica effettuata;
- APK prodotta ma non conforme al requisito scan completo: mobile/.expo/apk/keytrack-ble-scan-arm64.apk; SHA-256 FD4730989E78619D67F235B4CB2DB0C8058ECEF77F4AAFE2358AF919292D843D. APK precedenti preservate; backup/log/verifiche in mobile/.expo/ble-scan-build-20261012-232651/;
- Correzione mirata nel solo withCompleteBleScan: namespace tools e tools:remove per SCAN già presente; TypeScript, lint e 26 test superati. Prebuild fresh senza marker SCAN: il mod esegue l'azione prima del plugin BLE che aggiunge la dichiarazione assente. Verifica fermata prima di Gradle, nessuna nuova APK; backup in mobile/.expo/manifest-fix-build-20261013-220504/;
- Blocco manifest risolto nel solo withCompleteBleScan: creazione/normalizzazione idempotente di una dichiarazione SCAN con namespace tools e tools:remove="android:usesPermissionFlags", anche prima del mod BLE. Prebuild e processReleaseManifest superati; il report conferma il flag RxAndroidBLE REJECTED. TypeScript, lint, 26 test e 6 combinazioni mirate con il helper BLE reale superati; expo-doctor 20/21 per la patch già nota;
- APK conforme generata con una sola build locale release ARM64 (12m 28s), percorsi CMake corti: mobile/.expo/apk/keytrack-ble-scan-conforme-arm64.apk, SHA-256 4088866E67784466CFCD1218A3B1F3D23880782AE1298B0C60268C028280ECDD. Manifest binario verificato: una SCAN senza usesPermissionFlags/neverForLocation, CONNECT e posizione senza limiti SDK. Firma v2 con certificato di test invariato, bundle incluso identico al generato, BLE nativo presente; 38 sorgenti protetti invariati e 13 sorgenti eseguibili corrispondenti alla sourcemap. Tre APK precedenti preservate; backup/evidenze in mobile/.expo/manifest-final-build-20261013-221750/. Nessun test fisico TEL0073 effettuato;

### Web
- React + TypeScript + Vite creato;
- sviluppo funzionale rimandato dopo il mobile;
- modifiche locali presenti in package-lock.json.

### Prototipo precedente
Disponibile nella directory prototipo_mobile/, esclusivamente come riferimento.

---

## 14. Ordine di sviluppo

Ordine corrente:

1. fondamenta Laravel;
2. modello dati;
3. API minime;
4. mobile collegato a Laravel;
5. simulatore mobile;
6. autenticazione;
7. BLE reale;
8. resilienza/sync eventi;
9. web React;
10. testing e hardening.

L'ordine può cambiare solo con una decisione esplicita del progetto.

---

## 15. Regole di sviluppo

Ogni implementazione deve:

- risolvere un requisito concreto;
- evitare overengineering;
- essere TypeScript strict quando applicabile;
- mantenere separazione backend/mobile/web;
- non duplicare logica inutilmente;
- usare naming leggibile;
- avere error handling adeguato;
- evitare segreti nel repository;
- evitare hardcoding di URL/credenziali;
- mantenere il progetto compilabile dopo ogni task.

Non effettuare refactoring non richiesti durante task funzionali.

---

## 16. Git

Una sola repository Git alla root.

Non creare repository Git annidate.

Non committare:
- .env;
- node_modules;
- vendor;
- build artifacts;
- credenziali;
- chiavi API.

Fare modifiche piccole e coerenti per task.

---

## 17. Decision Log

Mantieni questa sezione aggiornata.

Decisioni attuali:

- Backend: Laravel.
- Database: MySQL.
- Mobile: React Native + Expo.
- Web: React + Vite.
- Backend unico: Laravel.
- Supabase eliminato dall'architettura finale.
- Mobile sviluppato prima del web.
- BLE solo mobile.
- Il prototipo precedente è solo riferimento.
- Evitare stato globale finché non necessario.
- Evitare dipendenze non necessarie.
- Su richiesta esplicita, diagnostica BLE Android anticipata rispetto all'autenticazione; protocollo eventi definitivo resta da concordare, nessun evento hardware generato dalla diagnostica.
- Navigazione mobile a quattro schede con Expo Router, come prescritto da mobile/AGENTS.md; stato applicativo e singola sessione BLE mantenuti sopra le schede con React Context, senza librerie di store.
- Peer nativi di Router (gesture-handler/reanimated/worklets) fissati alle versioni Expo SDK57; override del solo react-dom transitivo a 19.2.3 per mantenere compatibilita con React esistente, senza upgrade React/Expo/BLE.
- Su richiesta esplicita, ricerca BLE Android completa senza neverForLocation per il confronto TEL0073/nRF Connect; autorizzazioni di posizione foreground durante la sola scansione, nessuna lettura GPS. Tutti i dispositivi ricevuti conservati, paginazione UI e traccia callback limitata.

---

## 18. Current Work

### Current phase
Collaudo remoto del DFRobot TEL0073 e analisi del mancato rilevamento nella scansione BLE.
Laravel/MySQL resta la fonte di verita del conteggio e degli eventi confermati; BLE e simulatore separati.

### Completed
- Struttura backend/mobile/web e prototipo di riferimento disponibili.
- Device, KeyEvent, relazioni Eloquent e vincoli database implementati.
- Seeder demo e due endpoint GET con API Resources implementati.
- Migrazioni con seed e test backend superati nel task precedente.
- CONTEXT.md e AGENTS.md creati nella root.
- Home mobile con dispositivo demo, stato, conteggio, batteria e storico eventi.
- POST eventi transazionale, idempotente e con controllo del conteggio server.
- Client fetch configurabile, caricamento iniziale e aggiornamenti solo dopo conferma Laravel.
- Gestione errori/timeout e ricarica dati prima di ulteriori invii.
- Backend (10 test, 63 asserzioni), client (6 test), TypeScript, expo-doctor (21/21) e bundle Android superati.
- Flusso fetch reale -> Laravel REST -> MySQL verificato con dati temporanei rimossi.
- Prima passata estetica della home mobile con background del moschettone, conteggio centrale e pannelli simulatore/eventi più in basso.
- Trasporto BLE, profili DFRobot/nRF52832, buffering diagnostico e pannello assistenza implementati.
- TypeScript, lint, 12 test, prebuild Android, bundle e compilazione nativa Java BLE superati.
- Profili EAS preview/development APK e procedura di collaudo/esportazione log predisposti.
- Build APK release locale ARM64 e verifica firma/contenuto superate; nessuna build EAS cloud avviata.
- Revisione preconsegna: bug lifecycle/promise riprodotti e corretti con test mirati; 18 test, TypeScript e lint superati; APK rigenerata e verificata, nessun blocco software individuato per il primo collaudo.
- UI Home/Dispositivi/Eventi/Impostazioni implementata, contatore fisso e diagnostica condivisa preservata; TypeScript, lint, 18 test e bundle Android superati.
- APK UI ARM64 locale generata e firma verificata; APK BLE di riferimento preservata con SHA-256 invariato. Procedura e file modificati in mobile/UI_TESTING.md.
- Scansione completa verificata nel codice; tre bug riprodotti e corretti con test mirati (nomi/localName e listener dopo avvio fallito). TypeScript, lint e 21 test superati; analisi e ipotesi in mobile/BLE_TESTING.md.
- Scansione Android LowLatency, permessi senza neverForLocation, traccia limitata degli ID grezzi e rimozione del taglio RSSI a 100 implementati; 26 test e introspezione manifest superati. Nuova APK necessaria, non generata.
- APK scansione completa generata localmente, firma/bundle verificati; controllo del manifest finale bloccante per neverForLocation ripristinato dalla dipendenza. Una sola build, nessun tentativo ripetuto.
- Correzione definitiva del config plugin e verifica preventiva del merger superate; nuova APK conforme ARM64 compilata una sola volta, manifest incorporato, firma v2 e bundle verificati; APK precedenti preservate.

### In progress
APK conforme disponibile in mobile/.expo/apk/keytrack-ble-scan-conforme-arm64.apk: blocco tools:remove/neverForLocation risolto e verificato nel merger e nel manifest binario. Resta il collaudo fisico TEL0073 per confermare rilevamento, connessione e GATT; patch Expo invariata.

### Next
1. Collaudare APK, permessi, GATT e seriale sul TEL0073; condividere log diagnostici.
   Verificare anche quattro schede, font ingranditi, safe area/gesture navigation e tastiera; procedura in mobile/UI_TESTING.md.
   Per la scansione usare una build con le correzioni, annotare Android/versione APK e confrontare advertising nRF Connect senza connessioni attive; procedura in mobile/BLE_TESTING.md.
2. Concordare protocollo firmware, identita hardware/server e GATT nRF52832 prima dell'integrazione eventi BLE.
3. Implementare autenticazione Laravel e resilienza/sincronizzazione quando richieste.

### Known issues
- Warning Xdebug relativo al file di log non accessibile.
- Rendering e interazioni su telefono non verificati: client Expo/app mobile non rilevati per l'utente Android 0.
- expo-doctor 20/21: Expo 57.0.26 installato, 57.0.28 raccomandato; patch preservata per evitare upgrade non richiesti.
- Hardware BLE assente durante questo task; connessione, rendering e interazioni native della diagnostica da collaudare.
- Log/profili/dispositivo precedentemente selezionato sono temporanei; diagnostica in foreground, nessuna coda offline o inoltro eventi hardware senza protocollo confermato.
- Su telefono fisico configurare EXPO_PUBLIC_API_URL con l'indirizzo LAN del PC; la configurazione locale corrente e per emulatore Android.
- MAC_address obbligatorio solo nella migration modificata: model/seeder e schema MySQL non allineati; un migrate:fresh --seed richiede prima di risolvere questa discrepanza.
- Safe area UI migrata a react-native-safe-area-context; layout nativo e tastiera da verificare sul telefono (nessun ADB/AVD disponibile nel task UI).
- Protocollo BLE definitivo, UUID, payload, checksum e ACK da concordare con il firmware.
