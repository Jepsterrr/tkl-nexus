const FETCH_TIMEOUT_MS = 6000;

/**
 * Kör ett promise mot en timeout. Rejectar efter FETCH_TIMEOUT_MS så att
 * anroparens .catch() triggas och UI:t kan visa felvy med försök-igen-knapp
 * (Firestore-SDK:t hänger annars länge offline i stället för att kasta).
 * Timern städas när racet avgjorts — annars lever den kvar i onödan.
 */
export function withFetchTimeout<T>(promise: Promise<T>, ms = FETCH_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Fetch timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer)) as Promise<T>;
}
