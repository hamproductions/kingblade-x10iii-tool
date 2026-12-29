"""Opens the page in a real, muted Chrome, records what the player really plays and decodes it like the penlight does."""
import base64, json, math, struct, sys
from pathlib import Path
import qrcode
from PIL import Image
from playwright.sync_api import sync_playwright

base, out, strict = sys.argv[1], Path(sys.argv[2]), sys.argv[3] == 'new'
out.mkdir(parents=True, exist_ok=True)
MAGIC = b'&015$2#8)@_!(D^."'
DEFAULT = ['ff00000000', '0000ff0000', '000000ff00', 'ff23000000', '00ff000000', '1e00ff0000', 'ff004b0000', '93b9000000', '00a8140000', '00c6ae0700', 'ff2f4d0000', '5000d30000', '57ff000000', '00ff5e0c00', 'ff00110000']
OTHER = ['1400280000', '0a0a0a0a00']
PRESET = ['6400000000', '0064000000', '0000640000', '3232000000']
SCANNED = ['0a141e2800', 'ffffff0000', '00000064ff', '7f007f0000', '0101010100', '0033660000']

TAP = """(() => {
  const play = HTMLMediaElement.prototype.play;
  const context = new AudioContext({ sampleRate: 48000, latencyHint: 'playback' });
  const code = `registerProcessor('tap', class extends AudioWorkletProcessor {
    process([input]) { if (input[0]) this.port.postMessage(input[0].slice()); return true; }
  })`;
  window.tapReady = context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  HTMLMediaElement.prototype.play = function () {
    if (!this.tap) {
      const tap = new AudioWorkletNode(context, 'tap');
      this.tap = [];
      tap.port.onmessage = ({ data }) => this.tap.push(data);
      context.createMediaElementSource(this).connect(tap).connect(context.destination);
    }
    this.tap.length = 0;
    window.playing = this;
    return play.call(this);
  };
})();"""

class Broken(Exception):
    """The recording lost samples on the way, so it says nothing about the sound."""

def expected(colors):
    packets = []
    for n, color in enumerate(colors):
        r, g, b, w = bytes.fromhex(color)[:4]
        total = r + g + b
        if total > 255:
            r, g, b = (math.floor(x / total * 255 + .5) for x in (r, g, b))
        packets.append((0x80 + n, bytes([r, g, b, w]).hex()))
    return packets

def decode(samples):
    low = [s < -.05 for s in samples]
    received, i = [], 0
    while i + 200 <= len(low):
        if not low[i]:
            i += 1
            continue
        received.append(sum((not low[i + 20 * (bit + 1) + 1]) << bit for bit in range(8)))
        i += 200
    packets = []
    for at in range(0, len(received) - 13, 14):
        p = received[at:at + 14]
        swap = p[1] % 10 + 2
        p[swap], p[12] = p[12], p[swap]
        nonce = p[12] ^ MAGIC[p[1] & 15]
        for k in range(1, 12):
            p[k] ^= nonce ^ MAGIC[k - 1 + nonce % 5]
        if p[0] != 0xaa or p[13] != 0x55: raise Broken
        packets.append((p[1], bytes(p[2:6]).hex()))
    return packets

def fake_camera(path):
    code = qrcode.QRCode(border=4, box_size=14)
    code.add_data('Copyright RUIFAN\nKingblade x10iii\n' + '\n'.join(SCANNED))
    picture = code.make_image().convert('L')
    frame = Image.new('L', (1280, 960), 255)
    picture.thumbnail((900, 900), Image.NEAREST)
    frame.paste(picture, ((1280 - picture.width) // 2, (960 - picture.height) // 2))
    data = b'FRAME\n' + frame.tobytes() + b'\x80' * (1280 * 960 // 2)
    path.write_bytes(b'YUV4MPEG2 W1280 H960 F10:1 Ip A1:1 C420mpeg2\n' + data * 10)

results, notes = [], {}

def heard(page):
    page.wait_for_function('window.playing?.ended', timeout=20000)
    page.wait_for_timeout(800)
    raw = page.evaluate("""() => { const all = window.playing.tap.flatMap((part) => [...part]); const bytes = new Uint8Array(new Float32Array(all).buffer);
      let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); window.playing = undefined; return btoa(text); }""")
    data = base64.b64decode(raw)
    return decode(struct.unpack(f'<{len(data) // 4}f', data))

def note(page, step, shown, press, preview=False):
    want = [(0x41, expected(shown)[0][1])] if preview else expected(shown) + [(0x9e, f'{len(shown):02x}000000'), (0x9f, f'{len(shown):02x}000000')]
    for attempt in range(1, 6):
        press()
        try:
            got = heard(page)
            break
        except Broken:
            print('recording broken, playing again', attempt)
    else:
        sys.exit(f'{step}: no whole recording')
    ok = got == want
    results.append({'step': step, 'shown': [c for n, c in want if n < 0x9e], 'sent': [c for n, c in got if n < 0x9e], 'right': ok})
    print('RIGHT' if ok else 'WRONG', '|', step, '| on screen', want[0][1], '| sent', got[0][1] if got else 'nothing', f'| {len(got)} packets')

def install(page):
    return lambda: page.get_by_role('button', name='Install to Kingblade').click()

def open_page(browser, script=''):
    context = browser.new_context(viewport={'width': 1000, 'height': 900}, locale='en-US', permissions=['camera'])
    allowed = lambda request: request.method == 'GET' and (request.url.startswith((base, 'blob:', 'data:')) or '.jsdelivr.net/' in request.url)
    context.route('**/*', lambda route: route.continue_() if allowed(route.request) else route.abort())
    context.add_init_script(TAP + script)
    page = context.new_page()
    page.set_default_timeout(20000)
    page.goto(base)
    page.evaluate('window.tapReady')
    return page

with sync_playwright() as p:
    camera = Path('/tmp/code.y4m')
    fake_camera(camera)
    browser = p.chromium.launch(channel='chrome', args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-video-capture={camera}'])
    presets = json.dumps([{'name': 'Default List', 'colors': DEFAULT}, {'name': 'Test', 'colors': PRESET}, {'name': 'Other', 'colors': OTHER}])
    page = open_page(browser, f"if (!localStorage.getItem('presets')) localStorage.setItem('presets', {json.dumps(presets)});")
    page.on('pageerror', lambda error: print('PAGE ERROR', str(error)[:200]))
    page.on('console', lambda message: message.type in ('error', 'warning') and print('CONSOLE', message.text[:300]))
    page.on('requestfailed', lambda request: print('FAILED', request.method, request.url[:200]))
    page.get_by_text('1. ff00000000').wait_for()

    note(page, 'page just opened', DEFAULT, install(page))

    page.get_by_text('1. ff00000000').click()
    dialog = page.get_by_role('dialog', name='Edit')
    dialog.get_by_role('textbox').fill('0000640000')
    dialog.get_by_role('button', name='Save').click()
    dialog.wait_for(state='hidden')
    note(page, 'one color changed', ['0000640000', *DEFAULT[1:]], install(page))

    page.get_by_text('1. 0000640000').click()
    preview = lambda: dialog.get_by_role('button', name='Preview color').click()
    note(page, 'preview, window just opened', ['0000640000'], preview, preview=True)
    dialog.get_by_role('slider').nth(1).focus()
    for _ in range(5): page.keyboard.press('ArrowRight')
    note(page, 'preview after moving green', ['0005640000'], preview, preview=True)
    dialog.get_by_role('slider').nth(2).focus()
    for _ in range(5): page.keyboard.press('ArrowRight')
    dialog.get_by_role('button', name='Close', exact=True).click()
    dialog.wait_for(state='hidden')
    notes['blue moved, then "Close", color 1 is'] = page.get_by_text('1. ', exact=False).first.inner_text()

    page.get_by_role('combobox').click()
    page.get_by_role('option', name='Test').click()
    page.get_by_role('button', name='Load Preset').click()
    note(page, 'preset loaded', PRESET, install(page))

    page.get_by_role('combobox').click()
    page.get_by_role('option', name='Other').click()
    note(page, 'preset loaded, pressed in the same moment', OTHER, lambda: page.evaluate("""() => new Promise((done) => {
      const button = (text) => [...document.querySelectorAll('button')].find((one) => one.textContent.includes(text));
      button('Load Preset').click();
      setTimeout(() => { button('Install to Kingblade').click(); done(); });
    })"""))

    page.get_by_role('combobox').click()
    page.get_by_role('option', name='Other').click()
    notes['preset deselected, "Load Preset" can be pressed'] = page.get_by_role('button', name='Load Preset').is_enabled()
    page.keyboard.press('Escape')

    page.get_by_role('button', name='Show QR Code').click()
    page.wait_for_timeout(600)
    notes['window that shows the code'] = page.get_by_role('dialog').last.inner_text().split('\n')
    page.get_by_role('dialog').last.get_by_role('button', name='Close', exact=True).click()
    page.wait_for_timeout(600)

    page.get_by_role('button', name='Scan QR Code').click()
    page.wait_for_timeout(700)
    notes['window with the camera'] = page.get_by_role('dialog').last.inner_text().split('\n')
    page.screenshot(path=out / 'scan.png')
    try:
        page.get_by_text(f'1. {SCANNED[0]}').wait_for()
    except Exception:
        print('VIDEO', page.evaluate("[...document.querySelectorAll('video')].map((v) => [v.readyState, v.paused, v.videoWidth, v.videoHeight, v.currentTime, v.srcObject?.active])"))
        page.screenshot(path=out / 'not-scanned.png')
        raise
    page.wait_for_timeout(600)
    note(page, 'code scanned', SCANNED, install(page))
    page.screenshot(path=out / 'scanned.png')

    page = open_page(browser, "Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };")
    page.wait_for_timeout(1500)
    text = page.locator('body').inner_text()
    notes['full storage, page opened'] = 'Oopsie' not in text
    notes['full storage, said so'] = 'could not store this' in text
    page.screenshot(path=out / 'full.png')
    browser.close()

for key, value in notes.items(): print(key, ':', value)
(out / 'result.json').write_text(json.dumps({'sounds': results, 'notes': notes}, indent=1))
wrong = sum(not r['right'] for r in results)
print(f'{len(results) - wrong} of {len(results)} sounds carry the colors on the screen')
if strict and (wrong or not notes['full storage, page opened']): sys.exit(1)
