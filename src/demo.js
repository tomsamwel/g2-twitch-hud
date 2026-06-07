/**
 * Demo mode (?demo=1): replays a scripted, realistic IRL-stream chat.
 * Used for recording pitch clips — live chat from random channels can contain
 * anything; this keeps demo content safe and on-brand while showing the exact
 * same render pipeline. The header is labeled so it's honest.
 */

const SCRIPT = [
  [0,    { kind: 'status', user: '', text: 'DEMO · simulated chat replay' }],
  [400,  { kind: 'chat', user: 'trail_mix_42', text: 'this view is unreal' }],
  [1200, { kind: 'chat', user: 'hikerlife', text: 'POG mountains' }],
  [1900, { kind: 'chat', user: 'couchpotato99', text: 'how far to the top?' }],
  [2600, { kind: 'chat', user: 'dutchie_w', text: 'greetings from Utrecht!' }],
  [3300, { kind: 'chat', user: 'gearhead_t', text: 'what powerbank is that?' }],
  [4100, { kind: 'chat', user: 'eve_mod', text: 'Bear — chat says the left fork has the better view', isMod: true }],
  [5000, { kind: 'chat', user: 'lurker3000', text: 'first time here, this is so cool' }],
  [5800, { kind: 'chat', user: 'skyfan', text: 'KEKW the goat almost got you' }],
  [6500, { kind: 'chat', user: 'wanderer_ed', text: '@bear how is the battery holding up with the cooler?', isMention: true }],
  [7400, { kind: 'chat', user: 'trail_mix_42', text: 'drink some water you two' }],
  [8200, { kind: 'event', user: 'AlpineFan', text: 'SUB: AlpineFan subscribed for 14 months!' }],
  [9000, { kind: 'chat', user: 'hikerlife', text: 'water break water break' }],
  [9800, { kind: 'chat', user: 'vip_vera', text: 'the drone shot earlier was incredible', isVip: true }],
  [10600,{ kind: 'chat', user: 'couchpotato99', text: 'LOL' }],
  [11400,{ kind: 'chat', user: 'eve_mod', text: 'reminder: paragliding stream Saturday 10:00 CEST', isMod: true }],
  [12300,{ kind: 'chat', user: 'newviewer12', text: 'wait you are streaming this from a phone??' }],
  [13100,{ kind: 'chat', user: 'gearhead_t', text: 'belabox bonding, look it up, its magic' }],
  [14000,{ kind: 'chat', user: 'skyfan', text: '@eve will you do the tandem flight again?', isMention: true }],
  [14900,{ kind: 'chat', user: 'dutchie_w', text: 'this chat is faster than bear uphill' }],
  [15700,{ kind: 'event', user: 'MountainCrew', text: 'RAID: MountainCrew +63 viewers' }],
  [16500,{ kind: 'chat', user: 'raider_01', text: 'mountaincrew raid!!' }],
  [17200,{ kind: 'chat', user: 'raider_02', text: 'hello new stream' }],
  [18000,{ kind: 'chat', user: 'eve_mod', text: 'welcome raiders! IRL hiking stream, Italian Alps', isMod: true }],
  [18900,{ kind: 'chat', user: 'trail_mix_42', text: 'best timing, the summit is close' }],
  [19800,{ kind: 'chat', user: 'wanderer_ed', text: '@bear look behind you, eagle!', isMention: true }],
  [20700,{ kind: 'chat', user: 'hikerlife', text: 'EAGLE POG' }],
  [21500,{ kind: 'chat', user: 'vip_vera', text: 'clip it clip it', isVip: true }],
  [22400,{ kind: 'event', user: 'skyfan', text: 'SUB: skyfan gifted 5 subs to the community!' }],
  [23300,{ kind: 'chat', user: 'couchpotato99', text: 'gifted subs hype' }],
  [24200,{ kind: 'chat', user: 'newviewer12', text: 'ok I am following, this is great' }],
  [25100,{ kind: 'chat', user: 'eve_mod', text: 'summit in 10, stay hydrated chat', isMod: true }],
  [26000,{ kind: 'chat', user: 'dutchie_w', text: 'GO BEAR GO' }],
];

export function startDemoFeed(push) {
  const timers = SCRIPT.map(([t, msg]) => setTimeout(() => push(msg), t));
  return { close: () => timers.forEach(clearTimeout) };
}
