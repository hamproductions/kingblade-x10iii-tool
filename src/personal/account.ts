import type { Json } from '~/lib/personal-sync';
import { merge } from '~/lib/personal-sync';
import { localStorageCollection } from '~/lib/personal-sync/browser';
import { createDirect } from '~/lib/personal-sync/direct';
import { whole } from '~/lib/personal-sync/stored';
import type { Preset } from '~/types/preset';

export const ACCOUNT_URL = 'https://personal.ham-san.net/account/';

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

export const account = createDirect({
  app: 'king-blade',
  publicUrl: 'https://hamproductions.github.io/kingblade-x10iii-tool/',
  offersNewer: true,
  collections: {
    colours: localStorageCollection({
      mark: 'king-blade-colours',
      includes: (key) => key === 'presets' || key === 'current-preset',
      titles: { presets: 'Presets', 'current-preset': 'Current colours' },
      rules: {
        presets: (path) => (path.length === 0 ? joinPresets : undefined),
        'current-preset': (path) => (path.length === 0 ? whole : undefined)
      }
    })
  }
});

let opening: Promise<boolean> | undefined;

/** Runs before the page reads anything. Ends without an answer when the browser leaves to connect. */
export const openPersonal = async () => {
  opening ??= account.open().catch(() => false);
  if (await opening) await new Promise(() => {});
};
