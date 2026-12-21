export type Equipment = Record<'badge' | 'frame' | 'title', string | null>;
export type Achievement = {
  key: string;
  metric:
    'total' | 'best' | 'clears' | 'streak' | 'camera' | 'mornings' | 'returns' | 'wins' | 'league';
  target: number;
  goal: string;
  name: string;
  rarity: string;
  icon: string;
  color: string;
  frame: 'orbit' | 'prism' | 'crown';
  title: string;
};
export type Collection = { items: Achievement[]; owned: string[]; equipment: Equipment };
export type Reward = Achievement & { value: number; done: boolean; owned: boolean };
export const emptyCollection: Collection = {
  items: [],
  owned: [],
  equipment: { badge: null, frame: null, title: null },
};
export function cacheCollection(userId: string, collection: Collection) {
  try {
    localStorage.setItem('rep-clash:collection:' + userId, JSON.stringify(collection));
  } catch {
    /* Storage may be blocked. */
  }
}
export function cachedCollection(userId: string): Collection {
  try {
    const data = JSON.parse(localStorage.getItem('rep-clash:collection:' + userId) ?? 'null');
    if (data?.equipment && Array.isArray(data.items) && Array.isArray(data.owned)) return data;
  } catch {
    /* Fetch a fresh catalog on reconnect. */
  }
  return emptyCollection;
}

export function completedFirst(badges: Reward[]) {
  // Stable sort preserves catalog order within each group.
  return [...badges].sort(
    (a, b) => Number(b.owned) - Number(a.owned) || Number(b.done) - Number(a.done),
  );
}
