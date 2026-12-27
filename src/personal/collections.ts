import { hashOf, merge, type Json } from '~/lib/personal-sync';
import { localStorageCollection } from '~/lib/personal-sync/browser';
import { whole } from '~/lib/personal-sync/stored';
import type { Preset } from '~/types/preset';

const KEYS = ['presets', 'current-preset'];

type Keyed = Record<string, Preset>;

const isSame = (left: Preset, right: Preset) =>
  left.name === right.name && hashOf(left.colors) === hashOf(right.colors);

/**
 * Presets have no id and may share a name. What both devices knew is found by name and colours, then a
 * changed preset by its name. The rest is new, so another device's preset of the same name stays one of its own.
 */
const byKnown = (known: Preset[], presets: Preset[]): Keyed => {
  const free = new Set(known.keys());
  const places = new Array<string | undefined>(presets.length).fill(undefined);
  const match = (isIt: (left: Preset, right: Preset) => boolean) =>
    presets.forEach((preset, index) => {
      if (places[index]) return;
      const place = [...free].find((at) => isIt(known[at], preset));
      if (place === undefined) return;
      free.delete(place);
      places[index] = `known ${place}`;
    });
  match(isSame);
  match((left, right) => left.name === right.name);

  const added = new Map<string, number>();
  return Object.fromEntries(
    presets.map((preset, index) => {
      const place = places[index];
      if (place) return [place, preset];
      const key = `new ${preset.name}\n${hashOf(preset.colors)}`;
      const count = (added.get(key) ?? 0) + 1;
      added.set(key, count);
      return [`${key}\n${count}`, preset];
    })
  );
};

/** When both devices changed the same preset, the other device's keeps its place and this one's is added. */
const keepBothChanges = (before: Keyed, mine: Keyed, theirs: Keyed): Keyed =>
  Object.fromEntries(
    Object.entries(mine).map(([key, preset]) => {
      const [known, other] = [before[key], theirs[key]];
      const isChangedTwice =
        known &&
        other &&
        [known, other].every((one) => !isSame(one, preset)) &&
        !isSame(known, other);
      return [isChangedTwice ? `${key} here` : key, preset];
    })
  );

const joinPresets = (base: Json, mine: Json, theirs: Json) => {
  const known = (base ?? []) as Preset[];
  const [before, there] = [byKnown(known, known), byKnown(known, theirs as Preset[])];
  const joined = merge(
    base === undefined ? undefined : before,
    keepBothChanges(before, byKnown(known, mine as Preset[]), there),
    there,
    base === undefined ? 'theirs' : 'mine',
    (path) => (path.length === 1 ? whole : undefined)
  );
  return Object.values(joined.value as Keyed);
};

const colours = localStorageCollection({
  mark: 'king-blade-colours',
  includes: (key) => KEYS.includes(key),
  titles: { presets: 'Presets', 'current-preset': 'Current colours' },
  rules: {
    presets: (path) => (path.length === 0 ? joinPresets : undefined),
    'current-preset': (path) => (path.length === 0 ? whole : undefined)
  }
});

/** The clear button of the version before the sync removes both entries and leaves the mark. */
const isCleared = () => KEYS.every((key) => localStorage.getItem(key) === null);

export const collections = {
  colours: {
    ...colours,
    unreported: colours.unreported && {
      ...colours.unreported,
      check: () => !isCleared() && colours.unreported!.check()
    }
  }
};

/** The other apps on hamproductions.github.io keep their data in the same localStorage. */
export const clearOwnData = () =>
  Object.keys(localStorage)
    .filter((key) => KEYS.includes(key) || key.startsWith('personal-sync:king-blade'))
    .forEach((key) => localStorage.removeItem(key));
