/**
 * Renders the message buffer into a plain-text "screen" for the G2 display.
 *
 * Constraints (from Even Hub docs):
 * - 576x288 px canvas, single firmware font, no size/bold control, no monospace
 * - ~400-500 chars fill a full screen; textContainerUpgrade caps at 2000 chars
 * - \n works; text wraps at container width, firmware scrolls overflow
 *
 * We target ~46 chars/line, ~10 visible lines, and keep newest messages at the end
 * (firmware scroll position + a short screen means the tail is what you see).
 */

const LINE_WIDTH = 46;
const MAX_CHARS = 1800; // headroom under the 2000-char upgrade limit

/** Word-wrap text to LINE_WIDTH, returning an array of lines. */
function wrap(text, indent = '  ') {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? line + ' ' + w : w;
    if (candidate.length > LINE_WIDTH && line) {
      lines.push(line);
      line = indent + w;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Prefix marker per message type — single chars from the firmware glyph set. */
function marker(m) {
  if (m.kind === 'event') return '★ ';
  if (m.kind === 'status') return '· ';
  if (m.isMention) return '@ ';
  if (m.isBroadcaster || m.isMod) return '■ ';
  if (m.isVip) return '○ ';
  return '';
}

export const MODES = ['ALL', 'PRIORITY', 'ALERTS'];

/** Does message m pass the given filter mode? */
export function passes(m, mode) {
  if (m.kind === 'status') return true;
  if (mode === 'ALL') return true;
  if (mode === 'PRIORITY') return m.kind === 'event' || m.isMention || m.isMod || m.isBroadcaster || m.isVip;
  if (mode === 'ALERTS') return m.kind === 'event' || m.isMention;
  return true;
}

/** Build the full screen text from state. Newest message last. */
export function buildScreen({ channel, mode, messages }) {
  const header = `#${channel} · ${mode} · ${new Date().toTimeString().slice(0, 5)}`;
  const lines = [header, '─'.repeat(30)];
  for (const m of messages) {
    const head = marker(m) + (m.user ? m.user + ': ' : '');
    lines.push(...wrap(head + m.text));
  }
  let out = lines.join('\n');
  // Trim from the top (oldest) if over budget
  while (out.length > MAX_CHARS) {
    const cut = out.indexOf('\n', header.length + 32);
    if (cut === -1) break;
    out = header + '\n' + '─'.repeat(30) + '\n…' + out.slice(cut + 1).split('\n').slice(1).join('\n');
  }
  return out;
}
