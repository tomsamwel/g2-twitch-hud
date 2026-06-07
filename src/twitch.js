/**
 * Minimal anonymous Twitch IRC client over WebSocket.
 * Read-only: no OAuth needed (justinfan login). Works from any browser/WebView.
 * WebSockets are not subject to CORS, so this runs fine inside the Even App WebView
 * as long as wss://irc-ws.chat.twitch.tv is in the app.json network whitelist.
 */

// Host must match the app.json network whitelist entry exactly (no explicit port; 443 is the wss default).
const IRC_URL = 'wss://irc-ws.chat.twitch.tv';

/** Parse IRCv3 tags ("@key=value;key2=value2 ...") into an object. */
function parseTags(raw) {
  const tags = {};
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    tags[part.slice(0, i)] = part.slice(i + 1).replace(/\\s/g, ' ').replace(/\\:/g, ';').replace(/\\\\/g, '\\');
  }
  return tags;
}

/** Parse a single IRC line into { tags, prefix, command, params, trailing }. */
function parseLine(line) {
  let rest = line;
  let tags = {};
  if (rest.startsWith('@')) {
    const sp = rest.indexOf(' ');
    tags = parseTags(rest.slice(1, sp));
    rest = rest.slice(sp + 1);
  }
  let prefix = '';
  if (rest.startsWith(':')) {
    const sp = rest.indexOf(' ');
    prefix = rest.slice(1, sp);
    rest = rest.slice(sp + 1);
  }
  let trailing = '';
  const ti = rest.indexOf(' :');
  if (ti !== -1) {
    trailing = rest.slice(ti + 2);
    rest = rest.slice(0, ti);
  }
  const [command, ...params] = rest.split(' ');
  return { tags, prefix, command, params, trailing };
}

/**
 * Connect to a channel's chat.
 * onMessage receives normalized objects:
 *   { kind: 'chat'|'event'|'status', user, text, isMod, isBroadcaster, isSub, isVip, isMention }
 */
export function connectTwitchChat(channel, botName, onMessage) {
  const chan = channel.toLowerCase().replace(/^#/, '');
  const mentionNames = (botName || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  let ws = null;
  let closed = false;
  let backoff = 1000;

  function emitStatus(text) {
    onMessage({ kind: 'status', user: '', text });
  }

  function handle(line) {
    const msg = parseLine(line);
    switch (msg.command) {
      case 'PING':
        ws.send('PONG :' + msg.trailing);
        break;
      case '001':
        ws.send(`JOIN #${chan}`);
        break;
      case 'JOIN':
        emitStatus(`joined #${chan}`);
        break;
      case 'PRIVMSG': {
        const t = msg.tags;
        const user = t['display-name'] || msg.prefix.split('!')[0];
        const badges = t.badges || '';
        const lower = msg.trailing.toLowerCase();
        onMessage({
          kind: 'chat',
          user,
          text: msg.trailing,
          isMod: t.mod === '1' || badges.includes('moderator'),
          isBroadcaster: badges.includes('broadcaster'),
          isVip: badges.includes('vip'),
          isSub: badges.includes('subscriber') || badges.includes('founder'),
          isMention: mentionNames.some(n => n && lower.includes(n)),
        });
        break;
      }
      case 'USERNOTICE': {
        // subs, resubs, gift subs, raids — these are the "alerts"
        const t = msg.tags;
        const id = t['msg-id'] || '';
        const user = t['display-name'] || t.login || '?';
        let text = t['system-msg'] || '';
        if (id === 'raid') text = `RAID: ${user} +${t['msg-param-viewerCount']} viewers`;
        else if (id.includes('sub')) text = `SUB: ${text || user}`;
        if (text) onMessage({ kind: 'event', user, text });
        break;
      }
      case 'NOTICE':
        emitStatus(msg.trailing);
        break;
    }
  }

  function open() {
    ws = new WebSocket(IRC_URL);
    ws.onopen = () => {
      backoff = 1000;
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send('PASS SCHMOOPIIE');
      ws.send('NICK justinfan' + Math.floor(Math.random() * 80000 + 1000));
    };
    ws.onmessage = (e) => {
      for (const line of e.data.split('\r\n')) if (line) handle(line);
    };
    ws.onclose = () => {
      if (closed) return;
      emitStatus('reconnecting…');
      setTimeout(open, backoff);
      backoff = Math.min(backoff * 2, 15000);
    };
    ws.onerror = () => ws.close();
  }

  open();
  return { close: () => { closed = true; ws && ws.close(); } };
}
