import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { FaArrowsRotate } from 'react-icons/fa6';
import { account, ACCOUNT_URL } from './account';
import { Button } from '~/components/ui/button';
import { describeSync } from '~/lib/personal-sync/pages';

const subscribe = (listener: () => void) => account.sync.subscribe(listener);
const getStatus = () => account.sync.getStatus();
const isConnectedNow = () => account.isConnected();
const isConnectedOnServer = () => false;

/** With large text the words are wider than a phone. */
const WRAPS = { maxW: 'full', h: 'auto', minH: '10', py: '1.5', whiteSpace: 'normal' } as const;

export function AccountButton() {
  const { t, i18n } = useTranslation();
  const status = useSyncExternalStore(subscribe, getStatus, getStatus);
  const isConnected = useSyncExternalStore(subscribe, isConnectedNow, isConnectedOnServer);
  if (!isConnected) {
    return (
      <Button {...WRAPS} variant="subtle" onClick={() => void account.connect()}>
        <FaArrowsRotate />
        {t('sync_account')}
      </Button>
    );
  }
  return (
    <Button {...WRAPS} asChild variant="subtle">
      <a href={ACCOUNT_URL}>
        <FaArrowsRotate />
        {describeSync(status, undefined, i18n.language)}
      </a>
    </Button>
  );
}
