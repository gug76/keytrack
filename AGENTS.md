# KeyTrack Development Rules

## Mandatory context

PRIMA DI QUALSIASI MODIFICA AL CODICE:

1. Leggi integralmente `/CONTEXT.md`.
2. Verifica la sezione `Current Work`.
3. Ispeziona solamente i file necessari al task.
4. Rispetta stack, architettura e decisioni documentate.

Se il task dell'utente entra in conflitto con CONTEXT.md:
- NON prendere autonomamente una decisione architetturale;
- segnala il conflitto;
- chiedi conferma prima di cambiare una decisione già registrata.

## Scope discipline

Lavora solamente sull'area richiesta.

Non modificare backend/, mobile/ o web/ fuori scope senza necessità concreta.

Non effettuare:
- refactoring opportunistici;
- upgrade dipendenze non richiesti;
- sostituzioni di librerie non richieste;
- modifiche estetiche non correlate;
- nuove architetture speculative.

## Dependencies

Non aggiungere nuove dipendenze senza:
1. spiegare quale problema risolvono;
2. verificare che lo stack esistente non lo risolva già;
3. usare l'alternativa più semplice.

## Verification

Dopo ogni task esegui i controlli pertinenti.

Laravel:
- php artisan test
- altri comandi strettamente pertinenti

Mobile:
- npx tsc --noEmit
- npx expo-doctor quando configurazione Expo cambia

Web:
- npm run build
- npm run lint

Non dichiarare un task completato se i controlli pertinenti falliscono.

## Context maintenance

Alla fine di ogni task che modifica significativamente il progetto:

aggiorna esclusivamente le parti pertinenti di CONTEXT.md:

- Stato attuale
- Decision Log, solo se è stata presa una nuova decisione
- Current Work

NON riscrivere il documento intero.
NON alterare decisioni precedenti senza autorizzazione.

## Final response after each task

Riporta sempre:

1. cosa hai modificato;
2. file modificati;
3. test/comandi eseguiti;
4. risultato;
5. problemi ancora aperti;
6. eventuale modifica effettuata a CONTEXT.md.

## Critical rule

CONTEXT.md è la fonte di verità del progetto.

Il codice corrente resta comunque la fonte di verità sull'implementazione effettiva.

Se CONTEXT.md e codice divergono, segnala la divergenza invece di inventare una soluzione.
