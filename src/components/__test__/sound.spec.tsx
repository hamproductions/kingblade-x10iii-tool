import { render as renderDialog, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioCodePlayer } from '../AudioCodePlayer';
import { EditColorDialog } from '../dialog/EditColorDialog';
import { QRViewerDialog } from '../dialog/QRViewerDialog';
import { render } from '~/__test__/utils';
import { Page } from '~/pages/index/+Page';
import { decodeWave } from '~/utils/kbx3wave/__test__/decode';

const bytesOf = (blob: Blob) =>
  new Promise<Uint8Array>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob);
  });

let files: Blob[] = [];
let played: Blob[] = [];
const lastPlayed = async () => decodeWave(await bytesOf(played.at(-1)!));

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  files = [];
  played = [];
  URL.createObjectURL = (file: Blob) => `blob:${files.push(file)}`;
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement
  ) {
    played.push(files[Number(this.src.replace('blob:', '')) - 1]);
    return Promise.resolve();
  });
});

describe('the sound for the penlight', () => {
  it('carries the colors that are shown when the button is pressed', async () => {
    const [{ getByText, rerender }, user] = await render(
      <AudioCodePlayer colors={['6400000000', '0064000000']} />
    );
    await user.click(getByText('Install to Kingblade'));
    expect(await lastPlayed()).toEqual([
      { command: 0x80, color: '64000000' },
      { command: 0x81, color: '00640000' },
      { command: 0x9e, color: '02000000' },
      { command: 0x9f, color: '02000000' }
    ]);

    rerender(<AudioCodePlayer colors={['0000640500']} />);
    await user.click(getByText('Install to Kingblade'));
    expect(await lastPlayed()).toEqual([
      { command: 0x80, color: '00006405' },
      { command: 0x9e, color: '01000000' },
      { command: 0x9f, color: '01000000' }
    ]);
  });

  it('previews the color of the sliders, which is stored only by "Save"', async () => {
    const onColorChange = vi.fn();
    const user = userEvent.setup();
    renderDialog(<EditColorDialog open onColorChange={onColorChange} color="1122330000" />);
    await user.click(screen.getByText('Preview color'));
    expect(await lastPlayed()).toEqual([{ command: 0x41, color: '11223300' }]);

    for (const slider of screen.getAllByRole('slider')) {
      slider.focus();
      await user.keyboard('{ArrowRight}');
    }
    await user.click(screen.getByText('Preview color'));
    expect(await lastPlayed()).toEqual([{ command: 0x41, color: '12233401' }]);
    expect(onColorChange).not.toHaveBeenCalled();

    await user.click(screen.getByText('Save'));
    expect(onColorChange).toHaveBeenCalledExactlyOnceWith('1223340100');
  });
});

describe('the page', () => {
  it('names the window that shows the code', () => {
    renderDialog(<QRViewerDialog open value="code" />);
    expect(
      screen.getByText('Scan with other device or with Kingblade-compatible app')
    ).toBeVisible();
  });

  it('opens without room to store anything and says so', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const [{ getByText }] = await render(<Page />);
    expect(getByText('1. ff00000000')).toBeVisible();
    expect(getByText(/could not store this/)).toBeVisible();
  });

  it('says nothing about storing when it works', async () => {
    const [{ queryByText }] = await render(<Page />);
    expect(queryByText(/could not store this/)).toBeNull();
  });
});
