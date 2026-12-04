# KeyTrack

KeyTrack è un sistema hardware/software per contare e gestire chiavi (o piccoli oggetti) agganciate a un moschettone intelligente. Il dispositivo rileva fisicamente l'inserimento e la rimozione delle chiavi e comunica via Bluetooth Low Energy con un'app mobile, che sincronizza gli eventi con un backend centrale.

> **Stato:** progetto in sviluppo. Backend e app mobile (con simulatore e diagnostica BLE) funzionano; autenticazione, integrazione BLE reale degli eventi e interfaccia web sono ancora da fare.

## Come funziona

```
Hardware KeyTrack (nRF52832)
        │  BLE
        ▼
App mobile (React Native / Expo)
        │  HTTPS / REST
        ▼
API Laravel ──► MySQL
        ▲
        │  HTTPS / REST
Web (React / Vite)
```

Laravel è l'**unico backend centrale** ed è la fonte di verità per il conteggio e gli eventi confermati. Il BLE vive solo nell'app mobile: il backend non parla mai direttamente col dispositivo.

## Struttura del repository

| Cartella | Contenuto |
| --- | --- |
| `backend/` | API Laravel (PHP 8.3+), modelli, migrazioni, test |
| `mobile/` | App React Native + Expo (TypeScript), simulatore e diagnostica BLE |
| `web/` | App React + Vite (TypeScript), sviluppo rimandato dopo il mobile |
| `prototipo_mobile/` | Vecchia bozza (Supabase/Zustand), **solo riferimento**, non fa parte dell'architettura attuale |
| `CONTEXT.md` | Fonte di verità del progetto: decisioni, stato, prossimi passi |
| `AGENTS.md` | Regole di sviluppo per chi (o cosa) lavora sul codice |

## Stack

- **Backend:** Laravel 13, PHP ^8.3, Eloquent, migrazioni, REST API, MySQL
- **Mobile:** React Native 0.86, Expo SDK 57, Expo Router, TypeScript strict, `react-native-ble-plx`
- **Web:** React 19, Vite, TypeScript

## Requisiti

- PHP 8.3+ e Composer
- MySQL (database applicativo)
- Node.js e npm
- Per il mobile: Android Studio / un telefono Android; il BLE richiede una *development build* (non funziona in Expo Go)

## Avvio rapido

### Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Il file `.env.example` usa SQLite di default. Per usare MySQL, imposta in `.env`:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=keytrack
DB_USERNAME=root
DB_PASSWORD=
```

Poi:

```bash
php artisan migrate
php artisan serve        # http://localhost:8000
```

Test (usano SQLite in memoria):

```bash
php artisan test
```

### Mobile

```bash
cd mobile
npm install
cp .env.example .env.local
```

Imposta `EXPO_PUBLIC_API_URL` in `.env.local` (URL base di Laravel, **incluso `/api`**):

- emulatore Android: `http://10.0.2.2:8000/api`
- telefono fisico: sostituisci `10.0.2.2` con l'indirizzo LAN del PC

Poi:

```bash
npx expo run:android     # build di sviluppo + avvio
npm run typecheck        # tsc --noEmit
npm run lint
npm test                 # test Node su client REST, simulatore e BLE
```

Riavvia Expo dopo ogni cambio di configurazione. Per le APK (profili EAS `development`, `preview`, `preview-lan` per Laravel in HTTP su LAN) e il collaudo BLE vedi [`mobile/BLE_TESTING.md`](mobile/BLE_TESTING.md) e [`mobile/UI_TESTING.md`](mobile/UI_TESTING.md).

### Web

```bash
cd web
npm install
npm run dev
npm run build
npm run lint
```

## API

Base URL: `http://localhost:8000/api`. Al momento gli endpoint **non richiedono autenticazione**.

| Metodo | Endpoint | Descrizione |
| --- | --- | --- |
| `GET` | `/devices` | Elenco dei dispositivi |
| `GET` | `/devices/{device}/events` | Storico eventi del dispositivo, ordinato per `sequence_id` |
| `POST` | `/devices/{device}/events` | Registra un evento `INSERT` / `REMOVE` |

Esempio di `POST /devices/{device}/events`:

```json
{
  "sequence_id": 7,
  "type": "INSERT",
  "resulting_count": 5,
  "occurred_at": "2026-11-07T10:30:00Z"
}
```

Risposte:

- `201`: nuovo evento registrato
- `200`: evento già presente e identico (`"duplicate": true`), le ritrasmissioni sono idempotenti
- `409`: conflitto (sequenza obsoleta, conteggio incoerente, evento diverso con lo stesso `sequence_id`)
- `422`: payload non valido

Le risposte contengono `data.device`, `data.event` e `data.duplicate`. L'evento viene accettato solo se `resulting_count` è coerente con `current_key_count ± 1`; l'intera operazione avviene in una transazione con lock sul dispositivo.

## Modello dati

```
User 1──N Device 1──N KeyEvent
```

- **`devices`**: `user_id` (nullable), `name`, `hardware_id` (unico), `MAC_address`, `battery_level`, `current_key_count`, `is_connected`, `firmware_version`, `last_seen_at`
- **`key_events`**: `device_id`, `sequence_id`, `type` (`INSERT` | `REMOVE`), `resulting_count`, `occurred_at`, con vincolo unico `(device_id, sequence_id)` per garantire l'idempotenza

## Sviluppo senza hardware

Il mobile include un **simulatore** (in `mobile/src/simulator/`, attivabile da Impostazioni) che genera eventi `INSERT` / `REMOVE` e li invia a Laravel come farebbe il dispositivo reale. È tenuto separato dal codice BLE. Per provare tutto con dati di esempio, il seeder crea un utente demo e il dispositivo `KT-DEMO-001`.

## Problemi noti

- **`MAC_address`**: è obbligatorio nella migrazione di `devices`, ma non è in `$fillable`, nel seeder né in `DeviceResource`. Finché non viene allineato, `php artisan db:seed` / `migrate:fresh --seed` falliscono (i test funzionano perché usano `forceCreate`).
- Il protocollo BLE definitivo (UUID, payload, checksum, ACK) va ancora concordato con il firmware: la diagnostica BLE non interpreta né invia eventi a Laravel.
- Rendering e interazioni native dell'app non sono ancora verificati su dispositivo fisico.

## Roadmap

1. ✅ Fondamenta Laravel, modello dati, API minime
2. ✅ Mobile collegato a Laravel, simulatore, diagnostica BLE
3. ⏳ Collaudo fisico del modulo BLE (DFRobot TEL0073 / nRF52832)
4. ⬜ Autenticazione Laravel
5. ⬜ BLE reale e coda locale degli eventi (nessun evento perso se manca internet)
6. ⬜ Interfaccia web
7. ⬜ Testing e hardening

## Regole del progetto

- Stack vincolante: niente Supabase, Firebase, Redux, GraphQL ecc. senza approvazione esplicita
- Non introdurre complessità prima che esista un requisito che la richieda
- Una sola repository Git alla root; mai committare `.env`, `node_modules`, `vendor`, credenziali o build

I dettagli e il Decision Log sono in [`CONTEXT.md`](CONTEXT.md).
