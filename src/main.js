/**
 * Twitch Chat HUD for Even Realities G2 — entry point.
 *
 * Two output targets, same render pipeline:
 * 1. Real glasses / official simulator — via @evenrealities/even_hub_sdk bridge
 * 2. Browser mock (index.html) — for development and demo recording, no hardware needed
 *
 * Filter modes:
 *   ALL      — full chat
 *   PRIORITY — mods, broadcaster, VIPs, mentions, subs/raids
 *   ALERTS   — mentions and subs/raids only (heads-down mode for sketchy trails)
 *
 * Glasses gestures on the root page (per Even Hub QA):
 *   single tap  — cycle filter mode
 *   double tap  — exit via the system shutdown dialog (shutDownPageContainer(1))
 *
 * Lifecycle: pause pushing when backgrounded, resume on foreground, tear down the
 * WebSocket and timer on abnormal/system exit.
 */
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  CreateStartUpPageContainer,
  TextContainerUpgrade,
  BridgeEvent,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk';
import { connectTwitchChat } from './twitch.js';
import { startDemoFeed } from './demo.js';
import { buildScreen, passes, MODES } from './render.js';

const params = new URLSearchParams(location.search);
const DEFAULT_CHANNEL = 'evebonnet';
const LS_CHANNEL_KEY = 'twitchhud.channel';
const BUFFER_MAX = 60;
const UPDATE_MS = 900; // BLE budget: do not push more than ~1 update/sec
const CONTAINER_ID = 1;
const CONTAINER_NAME = 'chat';

const state = {
  channel: params.get('channel') || '',
  mentions: params.get('mentions') || 'bear,eve,evebonnet',
  mode: (params.get('mode') || 'PRIORITY').toUpperCase(),
  buffer: [],          // rolling list of received messages
  bridge: null,
  dirty: false,
  paused: false,       // true while backgrounded
  flushTimer: null,
  feed: null,          // active twitch/demo connection handle ({ close })
};

// ---------- render loop ----------

function visibleMessages() {
  return state.buffer.filter((m) => passes(m, state.mode)).slice(-14);
}

function screenText() {
  return buildScreen({ channel: state.channel, mode: state.mode, messages: visibleMessages() });
}

async function pushToGlasses(text) {
  if (!state.bridge) return;
  try {
    await state.bridge.textContainerUpgrade(new TextContainerUpgrade({
      containerID: CONTAINER_ID,
      containerName: CONTAINER_NAME,
      content: text,
      contentOffset: 0,
      contentLength: text.length,
    }));
  } catch (err) {
    console.warn('textContainerUpgrade failed', err);
  }
}

async function flush() {
  if (state.paused || !state.dirty) return;
  state.dirty = false;
  const text = screenText();
  renderMock(text);
  await pushToGlasses(text);
}

function startFlushTimer() {
  if (!state.flushTimer) state.flushTimer = setInterval(flush, UPDATE_MS);
}

function stopFlushTimer() {
  if (state.flushTimer) {
    clearInterval(state.flushTimer);
    state.flushTimer = null;
  }
}

function push(msg) {
  state.buffer.push(msg);
  if (state.buffer.length > BUFFER_MAX) state.buffer.shift();
  state.dirty = true;
}

function cycleMode() {
  state.mode = MODES[(MODES.indexOf(state.mode) + 1) % MODES.length];
  state.dirty = true;
  flush();
}

// ---------- feed (twitch or demo) ----------

function startFeed() {
  if (state.feed) return;
  if (params.get('demo')) {
    state.feed = startDemoFeed(push);
    return;
  }
  state.feed = connectTwitchChat(state.channel, state.mentions, push);
  push({ kind: 'status', user: '', text: `connecting to #${state.channel}…` });
}

function stopFeed() {
  if (state.feed) {
    try { state.feed.close(); } catch (err) { /* already closed */ }
    state.feed = null;
  }
}

// ---------- glasses bridge ----------

async function resolveChannel() {
  // URL param wins (dev and mock). Otherwise the channel saved on the phone. Otherwise the
  // default, so a launch from the glasses menu never shows a blank screen.
  if (state.channel) return;
  if (state.bridge) {
    try {
      const saved = await state.bridge.getLocalStorage(LS_CHANNEL_KEY);
      if (saved) { state.channel = saved; return; }
    } catch (err) { /* fall through to default */ }
  }
  state.channel = DEFAULT_CHANNEL;
}

async function persistChannel() {
  if (state.bridge && state.channel) {
    try { await state.bridge.setLocalStorage(LS_CHANNEL_KEY, state.channel); } catch (err) { /* non-fatal */ }
  }
}

async function exitApp() {
  if (!state.bridge) return;
  try {
    await state.bridge.shutDownPageContainer(1); // 1 = system exit dialog, per QA
  } catch (err) {
    console.warn('shutDownPageContainer failed', err);
  }
}

function teardown() {
  stopFlushTimer();
  stopFeed();
}

function handleEvenHubEvent(e) {
  // The SDK dispatches an EvenHubEvent: { textEvent?, sysEvent?, listEvent?, audioEvent?, jsonData? }.
  // Read whichever sub-event is present; each carries an OsEventTypeList eventType.
  const ev = e.detail || {};

  if (ev.textEvent) {
    // Root-page taps. Double tap exits; anything else (CLICK_EVENT, which the SDK may
    // normalize from 0 to undefined) cycles the filter mode.
    if (ev.textEvent.eventType === OsEventTypeList.DOUBLE_CLICK_EVENT) exitApp();
    else cycleMode();
    return;
  }

  if (ev.sysEvent) {
    switch (ev.sysEvent.eventType) {
      case OsEventTypeList.FOREGROUND_EXIT_EVENT:
        state.paused = true; // backgrounded: stop pushing to BLE
        break;
      case OsEventTypeList.FOREGROUND_ENTER_EVENT:
        state.paused = false; // resumed: redraw current state
        state.dirty = true;
        flush();
        break;
      case OsEventTypeList.ABNORMAL_EXIT_EVENT:
      case OsEventTypeList.SYSTEM_EXIT_EVENT:
        teardown();
        break;
    }
  }
}

async function initBridge() {
  // In a plain browser there is no bridge, so time out fast and run mock-only.
  const bridge = await Promise.race([
    waitForEvenAppBridge(),
    new Promise((resolve) => setTimeout(() => resolve(null), 2000)),
  ]);
  if (!bridge) {
    console.info('No Even App bridge — running in browser mock mode.');
    return false;
  }
  state.bridge = bridge;
  await resolveChannel();
  await persistChannel();
  const result = await bridge.createStartUpPageContainer(new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [new TextContainerProperty({
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 288,
      borderWidth: 0,
      borderColor: 0,
      paddingLength: 4,
      containerID: CONTAINER_ID,
      containerName: CONTAINER_NAME,
      content: `Twitch HUD\nconnecting to #${state.channel}…`,
      isEventCapture: 1,
    })],
  }));
  console.info('createStartUpPageContainer →', result);
  window.addEventListener(BridgeEvent.EvenHubEvent, handleEvenHubEvent);
  return true;
}

// ---------- browser mock UI (also the demo-recording surface) ----------

function renderMock(text) {
  const el = document.getElementById('screen');
  if (el) {
    el.textContent = text;
    const modeEl = document.getElementById('mode');
    if (modeEl) modeEl.textContent = state.mode;
  }
}

function initMockControls() {
  const btn = document.getElementById('cycle');
  if (btn) btn.addEventListener('click', cycleMode);
  const form = document.getElementById('channel-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = document.getElementById('channel-input').value.trim();
      if (v) location.search = '?channel=' + encodeURIComponent(v);
    });
  }
  const input = document.getElementById('channel-input');
  if (input) input.value = state.channel || DEFAULT_CHANNEL;
}

// ---------- boot ----------

async function boot() {
  initMockControls();
  await initBridge();
  if (!state.channel) state.channel = DEFAULT_CHANNEL; // mock fallback
  startFlushTimer();
  startFeed();
  flush();
}

boot();
