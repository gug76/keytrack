# KeyTrack Codebase Audit

Data audit: 2026-10-01

Scope: repository locale `C:\Users\barpe\Desktop\Keytrack\Keytrack`.

Nota metodologica: questo documento descrive solo cio' che esiste realmente nella codebase analizzata. Le parti non presenti non sono trattate come requisiti impliciti. Non sono state eseguite migrazioni, inizializzazioni di progetto, refactoring o modifiche al codice applicativo.

## 1. Executive Summary

La codebase corrente e' una bozza mobile Expo/React Native molto iniziale. Contiene una singola schermata, uno store Zustand, un servizio BLE, un servizio di sincronizzazione verso Supabase e configurazione Expo. Non contiene un backend Laravel, non contiene un frontend React web separato e non contiene migrations, models, controllers, API routes o database relazionale gestito dal repository.

Lo stack effettivo oggi diverge in modo sostanziale dallo stack target. La sincronizzazione cloud e l'autenticazione sono impostate su Supabase direttamente dal client mobile (`src/services/supabase.ts:4`, `src/services/supabase.ts:12`), mentre l'architettura target richiede Laravel come unica fonte centrale per utenti, autenticazione, dispositivi, eventi, storico, sincronizzazione cloud e API.

La parte BLE e' presente solo come servizio minimale (`src/services/bleService.ts:5`, `src/services/bleService.ts:11`), ma manca l'integrazione reale nella UI/lifecycle: `HomeScreen` non avvia scansione, connessione o monitor BLE, ma usa soltanto stato e simulatore (`src/screens/HomeScreen.tsx:6`, `src/screens/HomeScreen.tsx:28`). Il servizio BLE inoltre non compila per un import errato di `buffer ` con spazio finale (`src/services/bleService.ts:3`).

Il modello minimo `User -> Device -> KeyEvent` e' solo abbozzato lato client attraverso nomi tabella Supabase (`devices`, `key_events`) e un'interfaccia TypeScript `KeyEvent` (`src/store/useStore.ts:5`). Non esiste alcuna definizione server-side, migration o policy verificabile nel repository.

Conclusione tecnica: l'esistente e' recuperabile soprattutto come prototipo UI/BLE/simulatore e come bozza di payload `KeyEvent`; non e' ancora una base architetturale conforme a Laravel + React Native + React + database relazionale.

## 2. Current Repository Structure

Struttura reale non includendo `node_modules`, `.git` e `.expo`:

```text
.
|-- .env
|-- .gitignore
|-- AGENTS.md
|-- App - Copia.xxx
|-- App.tsx
|-- app.json
|-- index.ts
|-- LICENSE
|-- package-lock.json
|-- package.json
|-- tsconfig.json
|-- assets/
|   |-- android-icon-background.png
|   |-- android-icon-foreground.png
|   |-- android-icon-monochrome.png
|   |-- favicon.png
|   |-- icon.png
|   |-- splash-icon.png
|-- src/
|   |-- screens/
|   |   |-- HomeScreen.tsx
|   |-- services/
|   |   |-- bleService.ts
|   |   |-- supabase.ts
|   |   |-- syncService - Copia.zz
|   |   |-- syncService.ts
|   |-- store/
|       |-- useStore.ts
```

Osservazioni:

- Il repository Git effettivo e' nella sottocartella `Keytrack`; la directory padre `C:\Users\barpe\Desktop\Keytrack` non e' repository Git.
- Sono presenti `node_modules` e `package-lock.json`, quindi il package manager effettivo e' npm.
- Sono presenti `.expo/dev`, `.expo/web`, `.expo/devices.json` e `.expo/README.md`, ma `.expo/` e' ignorata da `.gitignore` (`.gitignore:6-7`).
- Non esistono directory native `android/` o `ios/`; sono ignorate come cartelle generate (`.gitignore:39-41`).
- Non esistono directory o file Laravel (`composer.json`, `artisan`, `routes/`, `database/`, `app/` PHP).
- Non esiste una web app React separata. L'unico riferimento web e' Expo web (`package.json:28`, `app.json:26-28`).
- Esistono due file copia/non standard: `App - Copia.xxx` e `src/services/syncService - Copia.zz`.
- Il working tree e' sporco: risultano modifiche a vari file applicativi, cancellazione di `Nuovo Documento di testo.env`, nuovo `.env`, e file copia non tracciati.

## 3. Current Technology Stack

| Area | Tecnologia attuale | Necessaria nello stack finale? | Note |
| ---- | ------------------ | ------------------------------ | ---- |
| Mobile runtime | Expo `~57.0.25` dichiarato, `57.0.26` installato | Da valutare | Expo e' compatibile con React Native, ma va confermato rispetto ai requisiti BLE/native build. |
| Mobile UI | React Native `0.86.3` | Si | Parte dello stack target mobile. |
| Linguaggio mobile | TypeScript `~6.0.3`, `strict: true` | Si | Configurazione minima in `tsconfig.json:2-5`. |
| React | React `19.2.3` | Si | Usato dalla app mobile; non esiste web app separata. |
| BLE | `react-native-ble-plx` `^3.5.1` | Si, mobile only | E' coerente con il principio BLE solo mobile, ma implementazione incompleta. |
| Backend cloud | Supabase JS `^2.117.2` | No | Sostituisce oggi il backend centrale, fuori dallo stack finale. |
| Auth client | Supabase Auth via `createClient` | No | L'autenticazione finale deve stare in Laravel. |
| Stato client | Zustand `^5.0.15` | Non necessario per default | Per questa scala puo' essere sostituito da React state/context o stato locale mirato. |
| Persistenza locale | AsyncStorage `^2.2.0` | Da limitare | Utile per cache minima/sessione mobile; non deve diventare database locale/offline-first complesso senza requisito. |
| Backend Laravel | Assente | Si | Manca completamente. |
| API REST Laravel | Assenti | Si | Nessuna route/controller API nel repository. |
| Database relazionale | Assente nel repository | Si | Nessuna migration o schema. |
| React web app | Assente | Si | Expo web non equivale a frontend React web separato che consuma Laravel. |
| Test | Assenti | Si | Nessun test applicativo rilevato. |
| Lint | Assente | Raccomandato | Nessuno script o config ESLint. |
| CI/CD | Assente | Non obbligatorio ora | Nessun workflow rilevato. |
| Firebase | Assente | No | Nessuna evidenza. |
| Redux | Assente | No | Nessuna evidenza. |
| Backend Node | Assente | No | Nessuna evidenza. |
| GraphQL | Assente | No | Nessuna evidenza. |
| Redis/Kafka/RabbitMQ/Elasticsearch | Assenti | No | Nessuna evidenza. |

## 4. Differences From Target Stack

Target dichiarato:

- Laravel
- React Native
- React
- relational database

Differenze principali:

- Backend Laravel assente: non ci sono `composer.json`, `artisan`, `routes/`, `database/`, migrations, Eloquent models, controllers, middleware o API resources.
- Supabase presente come backend effettivo lato client (`package.json:7`, `src/services/supabase.ts:4`, `src/services/syncService.ts:33-41`, `src/services/syncService.ts:69-73`, `src/services/syncService.ts:85-91`).
- Database non gestito dal repository: le tabelle `devices` e `key_events` sono solo chiamate da Supabase, non definite tramite migrations.
- Autenticazione backend non implementata: il client Supabase configura persistenza sessione (`src/services/supabase.ts:13-18`) ma non ci sono login/logout UI, Laravel auth o token API proprietari.
- Web React separato assente: `npm run web` lancia Expo web (`package.json:28`), non un frontend React TypeScript dedicato che parla con Laravel.
- Stato/persistenza/sync offline introdotti lato mobile (`src/store/useStore.ts:44-48`, `src/services/syncService.ts:13-29`) senza backend centrale target.

## 5. Mobile Audit

Struttura:

- Entry point Expo in `index.ts`, con `registerRootComponent(App)` (`index.ts:1-8`).
- `App.tsx` renderizza direttamente `HomeScreen` e `StatusBar` (`App.tsx:5-13`).
- Unica schermata reale: `src/screens/HomeScreen.tsx`.
- Non e' presente navigazione: nessun React Navigation, router, stack, tabs o deep linking applicativo.
- Non sono presenti hooks dedicati.
- Non sono presenti componenti riutilizzabili oltre agli elementi inline della screen.

UI e schermate:

- `HomeScreen` mostra titolo, stato connessione/simulatore, batteria, conteggio chiavi e controlli simulatore (`src/screens/HomeScreen.tsx:8-41`).
- I controlli simulatore invocano `triggerSimulatorEvent('INSERT')` e `triggerSimulatorEvent('REMOVE')` (`src/screens/HomeScreen.tsx:32-36`).
- Non ci sono schermate di pairing, onboarding, login, lista dispositivi, storico eventi, profilo utente, error states o empty states.

Gestione stato:

- Stato globale con Zustand (`src/store/useStore.ts:1`, `src/store/useStore.ts:27-61`).
- Stato presente: `keysCount`, `battery`, `events`, `isConnected`, `isSimulatorMode` (`src/store/useStore.ts:15-25`).
- Lo stato iniziale e' hardcoded: conteggio `0`, batteria `100`, disconnesso, simulatore off (`src/store/useStore.ts:28-32`).
- Non viene effettuato hydrate iniziale da AsyncStorage: `current_count` viene salvato ma mai letto al riavvio (`src/store/useStore.ts:45`).

Networking:

- Non ci sono chiamate REST HTTP verso Laravel.
- L'unico networking/cloud e' Supabase client (`src/services/supabase.ts:12-19`).
- `syncService` parla direttamente con tabelle remote Supabase (`src/services/syncService.ts:33-41`, `src/services/syncService.ts:69-73`, `src/services/syncService.ts:85-91`).

Error handling:

- `syncService.ts` logga errori bloccanti e ritorna senza propagare stato UI (`src/services/syncService.ts:43-49`, `src/services/syncService.ts:75-81`, `src/services/syncService.ts:93-99`, `src/services/syncService.ts:107-110`).
- `bleService.ts` cattura genericamente e imposta disconnessione, senza logging/telemetria/errore utente (`src/services/bleService.ts:43-45`).

Persistenza locale:

- Eventi offline salvati in AsyncStorage key `offline_events` (`src/store/useStore.ts:44`, `src/services/syncService.ts:13`).
- Conteggio salvato in `current_count` (`src/store/useStore.ts:45`) ma non recuperato al boot.
- La persistenza e' bozza offline-first, non ancora una strategia robusta: non ci sono retry scheduler, backoff, gestione concorrenza, limiti storage o migrazioni formato.

Codice reale vs mock/placeholder:

- Reale: `useStore.addEvent`, `syncEventsToCloud`, configurazione Supabase, servizio BLE minimale.
- Mock/simulatore: `triggerSimulatorEvent` genera eventi con `mac_address: 'SIM-00:11:22'` e `sequence_id: Date.now()` (`src/store/useStore.ts:50-59`).
- Placeholder/copia: `App - Copia.xxx` contiene lo scaffold iniziale Expo (`App - Copia.xxx:4-20`); `syncService - Copia.zz` contiene una variante non importata del servizio sync.

## 6. BLE Audit

Presenza:

- BLE e' implementato solo in `src/services/bleService.ts`.
- Dipendenza `react-native-ble-plx` presente in `package.json:15`.
- Expo plugin BLE configurato in `app.json:29-35` con background abilitato (`isBackgroundEnabled: true`).

Implementazione:

- Istanzia un singleton `BleManager` (`src/services/bleService.ts:5`).
- Espone `connectAndMonitor(macAddress)` (`src/services/bleService.ts:11`).
- Connette a un device per MAC/address/id (`src/services/bleService.ts:13`).
- Esegue discovery servizi/caratteristiche (`src/services/bleService.ts:14`).
- Monitora una caratteristica BLE (`src/services/bleService.ts:17-20`).
- Decodifica `characteristic.value` da Base64 (`src/services/bleService.ts:26-27`).
- Interpreta byte: `sequence_id` da offset 1, `event_type` da offset 3, `totalKeys` da offset 4 (`src/services/bleService.ts:30-32`).
- Aggiunge evento nello store (`src/services/bleService.ts:34-40`).

Problemi rilevati:

- BLOCKER: TypeScript non compila per import errato `import { Buffer } from 'buffer ';` con spazio finale (`src/services/bleService.ts:3`).
- HIGH: UUID non validi per formato BLE: `0000KT01 -0000 -1000 -8000 -00805 F9B34FB` e `0000KT02 -0000 -1000 -8000 -00805 F9B34FB` contengono caratteri non esadecimali (`KT`), spazi e casing/spaziatura non valida (`src/services/bleService.ts:8-9`).
- HIGH: Nessuna scansione BLE implementata; nessuna discovery UI; nessun filtro device; nessuna richiesta permessi runtime.
- HIGH: `connectAndMonitor` non e' chiamata da nessuna parte nella UI o nello store.
- HIGH: Nessuna gestione reconnessione, disconnect listener o cleanup della subscription `monitorCharacteristicForService`.
- HIGH: Nessun controllo lunghezza buffer prima di `readUInt16LE/readUInt8`; pacchetti corrotti o corti possono causare eccezioni (`src/services/bleService.ts:30-32`).
- HIGH: Nessun checksum, ACK o validazione di integrita' implementata.
- HIGH: Nessuna deduplica robusta per `sequence_id` lato mobile prima della sync.
- MEDIUM: `Device` e' importato ma non usato (`src/services/bleService.ts:1`).
- MEDIUM: Android permissions incomplete per scanning BLE moderno: sono presenti `BLUETOOTH`, `BLUETOOTH_ADMIN`, `BLUETOOTH_CONNECT`, ma manca evidenza di `BLUETOOTH_SCAN` e gestione location/permission runtime (`app.json:20-24`).
- MEDIUM: iOS non dichiara usage descriptions BLE in `app.json`; `ios` contiene solo `supportsTablet` (`app.json:9-11`).
- MEDIUM: La batteria e' stato statico a `100`; non ci sono characteristic battery o parsing battery (`src/store/useStore.ts:17`, `src/store/useStore.ts:29`).

## 7. Backend Audit

Laravel non esiste nella codebase corrente.

Verifiche effettuate:

- `composer.json`: assente.
- `artisan`: assente.
- `routes/`: assente.
- `database/`: assente.
- `app/` Laravel/PHP: assente.
- File `.php`: nessun file applicativo rilevato.

Conseguenze:

- Nessuna versione Laravel identificabile.
- Nessuna API HTTP/REST Laravel.
- Nessun controller.
- Nessun model Eloquent.
- Nessuna migration.
- Nessun middleware applicativo.
- Nessun sistema di autenticazione Laravel.
- Nessuna authorization policy.
- Nessuna validation request.
- Nessun error handling server-side.
- Nessun logging server-side.
- Nessun database relazionale dichiarato o gestito dal repository.

## 8. Web Audit

Non esiste una parte web React separata.

Evidenze:

- `package.json` espone `web: expo start --web` (`package.json:28`).
- `app.json` configura solo favicon Expo web (`app.json:26-28`).
- Non esistono `vite.config.*`, `src/main.tsx`, `index.html`, `react-router`, cartelle `web/`, `frontend/` o app React distinta.
- La UI web, se avviata via Expo web, sarebbe la stessa `HomeScreen` mobile, non un frontend web amministrativo o utente che consuma Laravel API.

Rischi:

- La logica cloud Supabase sarebbe condivisa anche nel bundle web se Expo web venisse usato, esponendo direttamente il client BaaS.
- Non c'e' separazione tra esperienza mobile BLE e web app; il web non deve gestire BLE secondo il principio architetturale.

## 9. Database Audit

Database nel repository: assente.

Evidenze indirette:

- `syncService` usa tabella `devices` e seleziona `id` filtrando per `mac_address` (`src/services/syncService.ts:33-41`).
- `syncService` usa tabella `key_events` e fa `upsert` su `device_id, sequence_id` (`src/services/syncService.ts:69-73`).
- Aggiorna `devices.total_keys` (`src/services/syncService.ts:85-91`).
- `KeyEvent` lato client contiene `id`, `mac_address`, `sequence_id`, `event_type`, `resulting_count`, `timestamp`, `synced` (`src/store/useStore.ts:5-13`).

Assenze:

- Nessuna migration.
- Nessuno schema relazionale.
- Nessuna foreign key.
- Nessun indice.
- Nessuna unique constraint verificabile su `(device_id, sequence_id)`.
- Nessuna tabella users definita.
- Nessun seed/factory.
- Nessuna policy di ownership device/eventi verificabile.

Modello minimo target:

- `User hasMany Devices`: non implementato.
- `Device belongsTo User, hasMany KeyEvents`: non implementato lato backend.
- `KeyEvent belongsTo Device`: non implementato lato backend.

## 10. Authentication & Security

Credenziali e `.env`:

- `.env` locale presente con variabili Supabase pubbliche (`.env:1-2`, valori non riportati qui).
- `.gitignore` ignora solo `.env*.local`, non `.env` generico (`.gitignore:33-34`), quindi `.env` puo' essere accidentalmente tracciato.
- Nello storico Git esiste un file tracciato `Nuovo Documento di testo.env` con credenziali Supabase; il file risulta ora cancellato nel working tree, ma il segreto rimane nello storico Git. I valori non sono riprodotti in questo audit.

Autenticazione:

- Supabase Auth e' configurato con AsyncStorage, refresh automatico e persistenza sessione (`src/services/supabase.ts:13-18`).
- Non esistono schermate login/logout.
- Non esiste autenticazione Laravel.
- Non esiste gestione token mobile/web verso API Laravel.

Autorizzazione e ownership:

- Il client cerca un device solo per `mac_address` (`src/services/syncService.ts:39`) senza alcun filtro utente lato client.
- L'audit non puo' verificare RLS/policy Supabase perche' schema e configurazione remota non sono nel repository.
- Non esiste enforcement server-side nel repository per ownership di dispositivi o accesso eventi.

Trust dei dati BLE:

- Il client accetta payload BLE e lo trasforma direttamente in evento persistibile (`src/services/bleService.ts:27-40`).
- Non c'e' checksum, firma, ACK, replay protection, deduplica robusta o validazione del range `resulting_count`.
- `event_type` interpreta ogni valore diverso da `0x00` come `REMOVE` (`src/services/bleService.ts:31`), quindi valori sconosciuti diventano eventi validi.

Error exposure/logging:

- Errori Supabase vengono serializzati in console (`src/services/syncService.ts:45`, `src/services/syncService.ts:77`, `src/services/syncService.ts:95`).
- Non esiste sanitizzazione o logging server-side.

CORS/rate limiting:

- Non verificabili: non esiste backend Laravel.

## 11. Build & Tooling Problems

Comandi eseguiti:

```text
npm run
.\node_modules\.bin\tsc.cmd --noEmit
npm ls --depth=0
npm audit --audit-level=low
npm outdated
```

Risultati:

- Package manager: npm, con `package-lock.json` lockfileVersion 3.
- Script disponibili: `start`, `android`, `ios`, `web` (`package.json:24-29`).
- Non ci sono script `build`, `test`, `lint`, `typecheck`.
- TypeScript check fallisce:

```text
src/services/bleService.ts(3,24): error TS2307: Cannot find module 'buffer ' or its corresponding type declarations.
```

- `npm ls --depth=0` completa correttamente e conferma dipendenze installate.
- `npm audit --audit-level=low` segnala 27 vulnerabilita' moderate, tutte transitive nell'albero Expo/uuid/xcode. Il report npm indica `uuid` con advisory `GHSA-w5hq-g745-h8pq` e "No fix available" per quel ramo transitive.
- `npm outdated` ha richiesto esecuzione fuori sandbox per permessi cache npm. Risultati principali:
  - `@react-native-async-storage/async-storage`: current `2.2.0`, latest `3.1.1`.
  - `@types/react`: current `19.2.18`, latest `19.3.0`.
  - `react`: current `19.2.3`, latest `19.3.0`.
  - `react-native`: current `0.86.3`, latest `0.87.1`.
  - `typescript`: current `6.0.3`, latest `7.0.2`.
- Lint non eseguibile: nessuno script/config trovato.
- Test non eseguibili: nessuno script/config/file test applicativo trovato.
- Diagnostica Laravel non eseguibile: Laravel assente.

## 12. Unnecessary Complexity

Elementi non necessari o da riconsiderare rispetto a React Native + React + Laravel + database:

| Elemento | Cosa fa oggi | Perche' sembra introdotto | Necessario? | Semplificazione target |
| -------- | ------------ | ------------------------- | ----------- | ---------------------- |
| Supabase JS | Backend cloud diretto dal client | Persistenza remota rapida per `devices` e `key_events` | No | Sostituire responsabilita' con API REST Laravel + DB relazionale. |
| Supabase Auth | Sessione client persistita in AsyncStorage | Autenticazione BaaS | No | Laravel auth/token API gestito dal backend. |
| `syncService` Supabase | Upsert diretto su tabelle remote | Sync cloud/offline-first | No nella forma attuale | Endpoint Laravel per invio eventi; eventuale coda locale minima nel mobile se richiesta. |
| Zustand | Store globale | Stato app rapido | Non dimostrato | React state/context o store locale per schermate semplici; mantenerlo solo se la complessita' UI cresce davvero. |
| AsyncStorage come coda eventi | Persistenza offline eventi | Bozza offline-first | Parziale | Tenere solo per sessione/cache/coda minima; la fonte centrale deve restare Laravel. |
| Expo web | Avvio web della stessa app mobile | Comodita' Expo | No come web target | Creare web React TS separato che consuma Laravel, se richiesto in fase successiva. |
| `syncService - Copia.zz` | Variante del servizio sync non importata | Backup/manual copy | No | Eliminabile in pulizia futura dopo decisione, non ora. |
| `App - Copia.xxx` | Scaffold Expo non usato | Backup/manual copy | No | Eliminabile in pulizia futura dopo decisione, non ora. |
| `expo-device` | Info device | Non usato nel codice sorgente | Non dimostrato | Rimuovere se resta inutilizzato in fase successiva. |
| `@react-native-community/cli` | CLI RN | Potenzialmente ridondante in Expo managed | Da verificare | Mantenere solo se serve a build/native workflow deciso. |

## 13. Reusable Code

Parti recuperabili:

- `HomeScreen` come prototipo visivo minimale di contatore/stato (`src/screens/HomeScreen.tsx:8-41`).
- `KeyEvent` come bozza di payload funzionale (`src/store/useStore.ts:5-13`), da riallineare con il modello Laravel.
- `triggerSimulatorEvent` come simulatore manuale per sviluppo/test UX (`src/store/useStore.ts:50-59`).
- Parsing iniziale del payload BLE come idea tecnica (`src/services/bleService.ts:27-32`), ma richiede validazione protocollo, UUID corretti, checksum/ACK/deduplica.
- Asset Expo in `assets/`.
- Config TypeScript strict (`tsconfig.json:2-5`).

Parti recuperabili solo concettualmente:

- Sync eventi: la responsabilita' funzionale e' corretta, ma l'implementazione deve diventare chiamata REST a Laravel invece di Supabase diretto.
- Persistenza locale eventi: puo' restare come coda minima se serve resilienza temporanea, ma non come architettura offline-first complessa.

## 14. Replacement Candidates

Candidate da sostituire mantenendo lo stack target:

- `src/services/supabase.ts`: sostituibile con un client HTTP REST verso Laravel, quando il backend esistera'.
- `src/services/syncService.ts`: sostituibile con un servizio API mobile che invia eventi a endpoint Laravel, ad esempio `POST /api/devices/{device}/events` o equivalente deciso in fase backend.
- Supabase Auth: sostituibile con autenticazione Laravel e token mobile/web.
- Tabelle remote Supabase `devices`/`key_events`: sostituibili con migrations Laravel per `users`, `devices`, `key_events`.
- Stato globale Zustand: sostituibile con React state/context se l'app resta semplice.
- Expo web: sostituibile con frontend React TypeScript separato, se il web deve avere ciclo build e routing propri.

Non sono stati effettuati questi cambiamenti.

## 15. Missing Foundations

Fondamenta mancanti rispetto al prodotto:

- Backend Laravel.
- API REST Laravel.
- Database relazionale locale o configurato.
- Migrations `users`, `devices`, `key_events`.
- Models Eloquent e relazioni.
- Autenticazione backend.
- Authorization per ownership device/eventi.
- Validation server-side degli eventi.
- Web React TypeScript separato.
- Navigazione mobile.
- Login mobile/web.
- Registrazione/pairing dispositivo.
- Scansione BLE.
- Permessi runtime Android/iOS.
- Riconnessione BLE.
- Cleanup BLE subscriptions.
- Protocollo BLE robusto: checksum, ACK, sequence dedupe, parsing validato.
- Storico eventi UI.
- Test unit/integration.
- Lint/format.
- CI.
- Documentazione README architetturale.

## 16. Critical Issues

### BLOCKER

- TypeScript non compila per import errato `buffer ` (`src/services/bleService.ts:3`). Evidenza: `tsc --noEmit` fallisce con `TS2307`.
- Backend Laravel assente: impossibile soddisfare architettura target con il repository attuale.
- Web React target assente: non esiste frontend React separato che comunichi con Laravel.

### HIGH

- Supabase e' backend effettivo dal client mobile (`src/services/supabase.ts:12-19`, `src/services/syncService.ts:33-91`), in conflitto con il principio Laravel come unica fonte centrale.
- Credenziali Supabase sono presenti nello storico Git in un file `.env` tracciato; vanno considerate compromesse e ruotate.
- `.env` locale non e' ignorato da `.gitignore` (`.gitignore:33-34`), quindi puo' essere committato accidentalmente.
- BLE service non e' collegato alla UI/app lifecycle; nessuna scansione o connessione reale viene avviata.
- UUID BLE non validi (`src/services/bleService.ts:8-9`).
- Nessuna validazione di buffer/protocollo BLE prima del parsing (`src/services/bleService.ts:27-32`).
- Nessuna ownership server-side verificabile per dispositivi/eventi.
- Sync aggiorna `devices.total_keys` usando `pendingEvents[0].resulting_count`, cioe' il primo evento pending, non necessariamente l'ultimo stato reale (`src/services/syncService.ts:85-91`).

### MEDIUM

- `current_count` viene salvato ma mai ricaricato al riavvio (`src/store/useStore.ts:45`).
- `addEvent` chiama `syncEventsToCloud` dopo `set`, ma lo storage e' scritto dentro callback `set` senza await diretto (`src/store/useStore.ts:42-48`); rischio race tra persistenza e sync.
- ID eventi generato con `Math.random()` (`src/store/useStore.ts:38`), non adatto a identificatori robusti.
- `event_type` tratta ogni byte diverso da `0x00` come `REMOVE` (`src/services/bleService.ts:31`).
- Android/iOS permissions BLE incomplete o non dimostrate (`app.json:9-24`).
- Nessun test/lint/CI.
- File copia non standard possono confondere build/audit futuri.
- `Device` importato e non usato (`src/services/bleService.ts:1`).

### LOW

- Formattazione incoerente in diversi file, ad esempio JSX non indentato in `App.tsx:9-13` e `HomeScreen.tsx:8-41`.
- `App - Copia.xxx` contiene scaffold Expo inutilizzato.
- `expo-device` e `@react-native-community/cli` non risultano usati direttamente dal codice applicativo.

## 17. Migration Effort Toward Target Stack

Per migrare verso Laravel + React Native + React senza introdurre backend paralleli servirebbe, a livello tecnico:

1. Creare o aggiungere backend Laravel nel repository o in sottoprogetto dedicato.
2. Definire database relazionale PostgreSQL o MySQL.
3. Implementare migrations minime: `users`, `devices`, `key_events`.
4. Implementare Eloquent models e relazioni:
   - `User hasMany Device`
   - `Device belongsTo User`
   - `Device hasMany KeyEvent`
   - `KeyEvent belongsTo Device`
5. Implementare autenticazione Laravel per mobile e web.
6. Implementare API REST per dispositivi, eventi e storico.
7. Sostituire chiamate Supabase con chiamate HTTPS REST al backend Laravel.
8. Decidere se mantenere una coda locale minima in AsyncStorage per resilienza temporanea.
9. Completare BLE mobile: scan, connect, permissions, monitor, cleanup, reconnect, validazione payload, sequence/ACK/checksum.
10. Aggiungere frontend React TypeScript web separato che consuma le stesse API Laravel.
11. Aggiungere test minimi backend e frontend/mobile dove il rischio e' maggiore.

Questa e' una descrizione dello sforzo, non una migrazione eseguita.

## 18. Existing Codebase Scenario

Sistemare la codebase attuale comporterebbe:

- Mantenere l'app Expo/React Native esistente come base mobile.
- Rimuovere progressivamente la dipendenza funzionale da Supabase.
- Correggere il build TypeScript.
- Completare il modulo BLE reale.
- Introdurre Laravel accanto all'app mobile.
- Ricablare sync/auth verso Laravel.
- Aggiungere web app React separata.
- Ripulire file copia, segreti e configurazione solo dopo decisione.

Pro:

- Si conserva il prototipo mobile e il simulatore.
- Meno spreco del lavoro gia' fatto su UI minimale e shape evento.

Contro:

- La parte realmente funzionante e' piccola.
- Il cloud attuale e' costruito attorno a Supabase, quindi va sostituito nelle responsabilita' centrali.
- Manca quasi tutto il backend target.

## 19. Clean Rebuild Scenario

Iniziare una nuova codebase pulita mantenendo esclusivamente Laravel + React Native + React comporterebbe:

- Definire subito struttura monorepo o repository organizzato con backend Laravel, mobile React Native, web React.
- Implementare prima il modello minimo User/Device/KeyEvent nel backend.
- Usare Laravel come unica API e fonte di verita'.
- Reimportare solo le parti utili: UI contatore, simulator event, bozza payload evento, asset.
- Ricostruire BLE in modo robusto con test/manual QA su device reale.
- Evitare Supabase/Zustand/offline-first finche' non c'e' un requisito concreto.

Pro:

- Architettura piu' coerente fin dall'inizio.
- Meno debito da tecnologie fuori target.
- Migliore separazione mobile/web/backend.

Contro:

- Richiede ricreare scaffold e integrazione iniziale.
- Il prototipo mobile va portato manualmente.
- Non elimina la necessita' di definire protocollo BLE e API con cura.

## 20. Evidence for Decision

Fatti verificati:

- Esiste solo un'app Expo/React Native TypeScript.
- Laravel non esiste.
- Web React separato non esiste.
- Database/migrations/models/controllers/API routes non esistono.
- Supabase e' presente e usato come backend dal client.
- BLE e' presente ma minimale, non collegato alla UI e non compilante.
- Lo store Zustand e AsyncStorage implementano una bozza di stato/sync locale.
- `tsc --noEmit` fallisce.
- Non ci sono test, lint o CI.
- Sono presenti credenziali Supabase nello storico Git.

Supposizioni ragionevoli, non verificate:

- Le tabelle remote Supabase potrebbero esistere, ma non sono verificabili dal repository.
- Il file `syncService - Copia.zz` sembra una versione piu' recente/alternativa del sync, ma non e' importato.
- Il progetto potrebbe essere stato creato da template Expo e poi modificato manualmente.

Dati tecnici per decidere:

- Se l'obiettivo e' arrivare rapidamente a stack target, il lavoro principale non e' refactoring ma introduzione delle fondamenta mancanti: Laravel, DB, API, auth, web.
- Se si conserva l'esistente, conviene trattarlo come prototipo mobile, non come architettura completa.
- Se si riparte puliti, le parti da salvare sono poche e chiaramente identificabili: UI base, simulatore, shape evento, idea di parsing BLE.
- In entrambi gli scenari, Supabase deve essere trattato come bozza precedente da sostituire se il vincolo Laravel rimane definitivo.
