import { collections } from './collections';
import { createDirect } from '~/lib/personal-sync/direct';

export const ACCOUNT_URL = 'https://personal.ham-san.net/account/';

export const account = createDirect({
  app: 'king-blade',
  publicUrl: 'https://hamproductions.github.io/kingblade-x10iii-tool/',
  offersNewer: true,
  collections
});

let opening: Promise<boolean> | undefined;

/** Runs before the page reads anything. Ends without an answer when the browser leaves to connect. */
export const openPersonal = async () => {
  opening ??= account.open().catch(() => false);
  if (await opening) await new Promise(() => {});
};
