import { buf2hex, range } from '../utils';
import { ruifan_decode } from '../ruifan-packet';

const FRAMES_PER_BIT = 20;
const BITS_PER_BYTE = 10;
const BYTES_PER_PACKET = 14;

/** Reads a sound file the way the penlight does and returns the command and the colour (RGBW) of each packet. */
export const decodeWave = (file: Uint8Array) => {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const bytesPerSample = view.getUint16(34, true) / 8;
  const start = range(file.length).find((i) => buf2hex(file.slice(i, i + 4)) === '64617461')! + 8;
  const isLow = (frame: number) => {
    const at = start + (frame * 2 + 1) * bytesPerSample - 2;
    return at + 2 <= file.length && view.getInt16(at, true) < 0;
  };

  const received: number[] = [];
  const frames = (file.length - start) / bytesPerSample / 2;
  for (let frame = 0; frame < frames; frame++) {
    if (!isLow(frame)) continue;
    const bits = range(8).map((bit) => !isLow(frame + (bit + 1) * FRAMES_PER_BIT + 1));
    received.push(bits.reduce((sum, bit, i) => sum + (bit ? 1 << i : 0), 0));
    frame += BITS_PER_BYTE * FRAMES_PER_BIT - 1;
  }

  return range(Math.floor(received.length / BYTES_PER_PACKET)).map((n) => {
    const packet = Uint8Array.from(
      received.slice(n * BYTES_PER_PACKET, (n + 1) * BYTES_PER_PACKET)
    );
    ruifan_decode(packet);
    return { command: packet[1], color: buf2hex(packet.slice(2, 6)) };
  });
};
