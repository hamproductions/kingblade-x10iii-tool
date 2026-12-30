import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { HStack } from 'styled-system/jsx';
import { playColors } from '~/utils/playColors';

export function AudioCodePlayer(props: { colors: string[] }) {
  const playerRef = useRef<HTMLAudioElement>(null);
  const { colors } = props;
  const { t } = useTranslation();

  const playAudio = async () => {
    const player = playerRef.current;
    if (!player) return;
    await playColors(player, colors, { bitDepth: '16', volume: 0.5 });
  };

  const stopAudio = () => {
    const player = playerRef.current;
    if (!player) return;
    player.pause();
  };

  return (
    <>
      <audio ref={playerRef}>
        <track kind="captions" />
      </audio>
      <HStack justifyContent="center" flexWrap="wrap">
        <Button
          onClick={() => {
            void playAudio();
          }}
          maxW="full"
          h="auto"
          minH="10"
          whiteSpace="normal"
        >
          {t('install_to_kingblade')}
        </Button>
        <Button
          variant="subtle"
          onClick={() => {
            stopAudio();
          }}
        >
          {t('stop')}
        </Button>
      </HStack>
    </>
  );
}
