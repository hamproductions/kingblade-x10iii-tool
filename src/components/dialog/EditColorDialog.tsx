import { FaXmark } from 'react-icons/fa6';
import type { DialogRootProps } from '@ark-ui/react';
import { padStart } from 'lodash-es';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/button';
import { IconButton } from '../ui/icon-button';
import { Dialog } from '../ui/dialog';
import { Input } from '../ui/input';
import { Slider } from '../ui/slider';
import { FormLabel } from '../ui/form-label';
import { Box, HStack, Stack } from 'styled-system/jsx';
import { colorsToHex, splitRGBW } from '~/utils/colors';
import { playColors } from '~/utils/playColors';

export function EditColorDialog(
  props: DialogRootProps & { color: string; onColorChange: (newColor: string) => void }
) {
  const playerRef = useRef<HTMLAudioElement>(null);

  const { color, onColorChange, onOpenChange } = props;
  const [tmpColor, setTmpColor] = useState(color);
  const { t } = useTranslation();

  useEffect(() => {
    setTmpColor(color);
  }, [color]);

  const [r, g, b, w] = splitRGBW(tmpColor);

  const handleSave = () => {
    onColorChange(tmpColor);
    onOpenChange?.({ open: false });
  };

  const playAudio = async () => {
    const player = playerRef.current;
    if (!player) return;
    await playColors(player, [tmpColor], { preview: true, volume: 1 });
  };

  const stopAudio = () => {
    const player = playerRef.current;
    if (!player) return;
    player.currentTime = 0;
    player.pause();
  };

  return (
    <>
      <Dialog.Root {...props}>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content w="sm" minW="0" maxW="calc(100vw - 2rem)" my="auto">
            <Stack gap="8" p="6">
              <Stack gap="1">
                <Dialog.Title>{t(`edit_color.title`)}</Dialog.Title>
                <Dialog.Description>{t(`edit_color.description`)}</Dialog.Description>
                <Input
                  aria-label={t('edit_color.code')}
                  value={tmpColor}
                  onChange={(e) => setTmpColor(e.target.value)}
                />
                <Box
                  style={{ backgroundColor: colorsToHex(tmpColor) }}
                  aspectRatio="1"
                  border="1px solid"
                  borderColor="border.default"
                  rounded="md"
                />
                <Stack>
                  <Stack>
                    <FormLabel>
                      {t('red')}: {r}
                    </FormLabel>
                    <Slider
                      label={t('red')}
                      value={[r]}
                      min={0}
                      step={1}
                      max={255}
                      marks={[
                        { value: 0, label: '0' },
                        { value: 128, label: '128' },
                        { value: 255, label: '255' }
                      ]}
                      onValueChange={({ value }) => {
                        setTmpColor(
                          padStart(Number(value[0]).toString(16), 2, '0') + tmpColor.slice(2)
                        );
                      }}
                      mb={4}
                    />
                  </Stack>
                  <Stack>
                    <FormLabel>
                      {t('green')}: {g}
                    </FormLabel>
                    <Slider
                      label={t('green')}
                      value={[g]}
                      min={0}
                      max={255}
                      step={1}
                      marks={[
                        { value: 0, label: '0' },
                        { value: 128, label: '128' },
                        { value: 255, label: '255' }
                      ]}
                      onValueChange={({ value }) => {
                        setTmpColor(
                          tmpColor.slice(0, 2) +
                            padStart(Number(value[0]).toString(16), 2, '0') +
                            tmpColor.slice(4)
                        );
                      }}
                      mb={4}
                    />
                  </Stack>
                  <Stack>
                    <FormLabel>
                      {t('blue')}: {b}
                    </FormLabel>
                    <Slider
                      label={t('blue')}
                      value={[b]}
                      min={0}
                      step={1}
                      max={255}
                      marks={[
                        { value: 0, label: '0' },
                        { value: 128, label: '128' },
                        { value: 255, label: '255' }
                      ]}
                      onValueChange={({ value }) => {
                        setTmpColor(
                          tmpColor.slice(0, 4) +
                            padStart(Number(value[0]).toString(16), 2, '0') +
                            tmpColor.slice(6)
                        );
                      }}
                      mb={4}
                    />
                  </Stack>
                  <Stack>
                    <FormLabel>
                      {t('white')}: {w}
                    </FormLabel>
                    <Slider
                      label={t('white')}
                      value={[w]}
                      min={0}
                      step={1}
                      max={255}
                      marks={[
                        { value: 0, label: '0' },
                        { value: 128, label: '128' },
                        { value: 255, label: '255' }
                      ]}
                      onValueChange={({ value }) => {
                        setTmpColor(
                          tmpColor.slice(0, 6) +
                            padStart(Number(value[0]).toString(16), 2, '0') +
                            tmpColor.slice(8)
                        );
                      }}
                      mb={4}
                    />
                  </Stack>
                </Stack>
              </Stack>
              <audio ref={playerRef}>
                <track kind="captions" />
              </audio>
              <HStack flexWrap="wrap">
                <Button
                  onClick={() => {
                    void playAudio();
                  }}
                >
                  {t('preview_color')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    stopAudio();
                  }}
                >
                  {t('stop')}
                </Button>
              </HStack>
              <HStack gap="3" width="full" direction="row">
                <Dialog.CloseTrigger asChild>
                  <Button variant="outline" flex="1" minW="0">
                    {t('dialog.close')}
                  </Button>
                </Dialog.CloseTrigger>
                <Button onClick={handleSave} flex="1" minW="0">
                  {t('edit_color.save')}
                </Button>
              </HStack>
            </Stack>
            <Dialog.CloseTrigger asChild position="absolute" top="2" right="2">
              <IconButton aria-label={t('dialog.close_dialog')} variant="ghost" size="sm">
                <FaXmark />
              </IconButton>
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Dialog.Root>
    </>
  );
}
