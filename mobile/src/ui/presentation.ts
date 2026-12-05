/** Presentation only: original errors remain in application state and diagnostics. */
export function serverMessage(error: string): string {
  if (/configura|configurazione/i.test(error)) return 'Collegamento al server da configurare.';
  if (/cambiati|rifiutato|evento non valido/i.test(error)) return 'Dati da aggiornare. Ricarica prima di continuare.';
  if (/raggiungere|non ha risposto|HTTP 5\d\d/i.test(error)) return 'Server non raggiungibile. Riprova tra poco.';
  return 'Dati non disponibili. Ricarica per riprovare.';
}
export function bluetoothLabel(state: string): string {
  return ({ PoweredOn: 'Attivo', PoweredOff: 'Spento', Unauthorized: 'Permessi da concedere',
    Unsupported: 'Non disponibile', Resetting: 'Riavvio in corso' } as Record<string, string>)[state] ?? 'Da verificare';
}
export function connectionLabel(state: string): string {
  return ({ idle: 'Non connesso', scanning: 'Ricerca in corso', connecting: 'Connessione in corso',
    connected: 'Connesso', disconnecting: 'Disconnessione in corso', reconnecting: 'Riconnessione in corso' } as Record<string, string>)[state] ?? 'Non connesso';
}
/** Anchor the counter inside the original image's luminous circle, preserving the asset. */
export function counterArtwork(width: number, height: number) {
  const artWidth = Math.min(Math.max(width, 1), Math.max(height, 1) / 0.98);
  const artHeight = artWidth * 16 / 9;
  return { width: artWidth, height: artHeight, left: (width - artWidth) / 2,
    top: height / 2 - artHeight * 0.433, diameter: artWidth * 0.235 };
}
