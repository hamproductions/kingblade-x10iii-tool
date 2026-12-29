import { generateAudioFile } from './kbx3wave';

/** Makes the sound at the moment of the press, so that it always carries the colours on the screen. */
export const playColors = async (
  player: HTMLAudioElement,
  colors: string[],
  { volume, ...options }: { volume: number } & Parameters<typeof generateAudioFile>[1]
) => {
  URL.revokeObjectURL(player.src);
  player.src = URL.createObjectURL(
    new Blob([generateAudioFile(colors, options)], { type: 'audio/wav' })
  );
  player.volume = volume;
  await player.play();
};
