export type TournamentChromeMeta = {
  id: string;
  name: string;
  eventType: string;
  date: string;
  editTitle: string;
};

type ChromeSnapshot = {
  metas: Map<string, TournamentChromeMeta>;
};

const SERVER_CHROME: ChromeSnapshot = { metas: new Map() };
const listeners = new Set<() => void>();
let snapshot: ChromeSnapshot = SERVER_CHROME;
let editHandler: (() => void) | null = null;

function emit(next: ChromeSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function subscribeTournamentChrome(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTournamentChromeSnapshot(): ChromeSnapshot {
  return snapshot;
}

export function getTournamentChromeServerSnapshot(): ChromeSnapshot {
  return SERVER_CHROME;
}

export function publishTournamentChrome(meta: TournamentChromeMeta) {
  const current = snapshot.metas.get(meta.id);
  if (
    current &&
    current.name === meta.name &&
    current.eventType === meta.eventType &&
    current.date === meta.date &&
    current.editTitle === meta.editTitle
  ) {
    return;
  }
  const metas = new Map(snapshot.metas);
  metas.set(meta.id, meta);
  emit({ metas });
}

export function setTournamentEditHandler(handler: (() => void) | null) {
  editHandler = handler;
}

export function runTournamentEdit() {
  editHandler?.();
}
