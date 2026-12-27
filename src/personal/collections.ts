import { merge, type Json } from '~/lib/personal-sync';
import { localStorageCollection } from '~/lib/personal-sync/browser';
import { whole } from '~/lib/personal-sync/stored';
import type { Preset } from '~/types/preset';

const KEYS = ['presets', 'current-preset'];

/** Presets have no id and may share a name, so the second one of a name is a preset of its own. */
const byName = (presets: Preset[]) => {
  const seen = new Map<string, number>();
  return Object.fromEntries(
    presets.map((preset) => {
      const count = (seen.get(preset.name) ?? 0) + 1;
      seen.set(preset.name, count);
      return [`${preset.name}\n${count}`, preset];
    })
  );
};

const joinPresets = (base: Json, mine: Json, theirs: Json) => {
  const before = base === undefined ? undefined : byName(base as Preset[]);
  const joined = merge(
    before,
    byName(mine as Preset[]),
    byName(theirs as Preset[]),
    before ? 'mine' : 'theirs',
    (path) => (path.length === 1 ? whole : undefined)
  );
  return Object.values(joined.value as Record<string, Preset>);
};

export const collections = {
  colours: localStorageCollection({
    mark: 'king-blade-colours',
    includes: (key) => KEYS.includes(key),
    titles: { presets: 'Presets', 'current-preset': 'Current colours' },
    rules: {
      presets: (path) => (path.length === 0 ? joinPresets : undefined),
      'current-preset': (path) => (path.length === 0 ? whole : undefined)
    }
  })
};

/** The other apps on hamproductions.github.io keep their data in the same localStorage. */
export const clearOwnData = () =>
  Object.keys(localStorage)
    .filter((key) => KEYS.includes(key) || key.startsWith('personal-sync:king-blade'))
    .forEach((key) => localStorage.removeItem(key));
