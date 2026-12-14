import { fileURLToPath } from 'node:url';
import 'framer-motion';
import { build } from 'esbuild';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const storage = new Map();
const timers = [];
globalThis.window = { addEventListener() {}, removeEventListener() {}, localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) }, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; } };
globalThis.localStorage = window.localStorage;
// Simulate an existing tablet's persisted settings before the new channels existed.
storage.set('royal-water-villa-shabbat-mode', JSON.stringify({ state: { shabbatMode: { active: true, devices: { pergolaLight: { schedule: [{ id: 'saved', type: 'on', time: '18:30', label: '' }] } } } }, version: 0 }));
const source = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const output = new URL('./.lighting-test-bundle.mjs', import.meta.url);
const result = await build({ stdin: { contents: source + `\nexport { AreaDevicePanel, ShabbatModePanel }; export { devices, scenes, lightDeviceIds } from './config/devices'; export { translations } from './i18n/translations'; export { useLanguageStore } from './i18n/useLanguageStore'; export { useSmartHomeStore } from './store/useSmartHomeStore'; export { createHomeAssistantProvider } from './providers/homeAssistantProvider';`, resolveDir: fileURLToPath(new URL('../src', import.meta.url)), loader: 'tsx' }, bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic', packages: 'external', loader: { '.png': 'dataurl' }, define: { 'import.meta.env': JSON.stringify({ DEV: false, VITE_ENABLE_HA: 'true' }) } });
await writeFile(output, result.outputFiles[0].text);
const app = await import(output.href);
await unlink(output);
const { devices, scenes, lightDeviceIds, translations, useSmartHomeStore: store } = app;
const ids = ['stoneWallLight1', 'stoneWallLight2'];
let entityStates = new Map(devices.map(d => [d.entityId, 'off']));
let calls = [];
let fail = false;
globalThis.fetch = async (url, init) => {
  if (fail) return new Response('offline', { status: 503 });
  if (init?.method === 'POST') {
    const command = JSON.parse(init.body); calls.push(command);
    entityStates.set(command.data.entity_id, command.service === 'turn_on' ? 'on' : 'off');
    return Response.json({});
  }
  const requested = new URL(url, 'http://test').searchParams.get('entity_id').split(',');
  return Response.json({ states: requested.filter(id => entityStates.has(id)).map(id => ({ entity_id: id, state: entityStates.get(id) })) });
};

await test('both independent channels have exact mappings and complete translations', () => {
  assert.equal(devices.length, 15);
  assert.equal(new Set(devices.map(d => d.entityId)).size, 15);
  ids.forEach((id, index) => {
    const d = devices.find(d => d.id === id);
    assert.equal(d.entityId, `switch.tvrt_qyr_lbnym_stonewall_switch_${index + 1}`);
    assert.equal(d.area, 'outdoor'); assert.equal(d.kind, 'light'); assert.ok(lightDeviceIds.includes(id));
    Object.values(translations).forEach(t => { assert.ok(t.devices[id].name); assert.ok(t.devices[id].subtitle); });
  });
  assert.equal(translations.he.devices.stoneWallLight1.name, 'תאורת קיר לבנים - צד 1');
});
await test('existing scene presets are preserved exactly', () => {
  assert.deepEqual(scenes.map(s => [s.id, s.deviceStates]), [
    ['arrival', { salonCeilingSpots: { isOn: true }, salonLedWall: { isOn: true }, pergolaLight: { isOn: true }, wallLight: { isOn: true } }],
    ['poolEvening', { poolLight: { isOn: true }, outdoorBarLight: { isOn: true }, pergolaLight: { isOn: true }, backPathwayLight: { isOn: true } }],
    ['sleep', Object.fromEntries(['salonCeilingSpots', 'salonLedWall', 'pergolaLight', 'wallLight', 'backPathwayLight', 'poolLight', 'outdoorBarLight', 'outdoorWallLight', 'bathroomLight', 'bedroomFanLight', 'bedroomAc', 'bathroomHeater'].map(id => [id, id === 'bedroomAc' ? { isOn: false, hvacMode: 'off' } : { isOn: false }]))]
  ]);
});
await test('old Shabbat storage merges independent defaults without changing saved times', () => {
  const mode = store.getState().shabbatMode;
  assert.equal(mode.devices.pergolaLight.schedule[0].time, '18:30');
  ids.forEach(id => { assert.equal(mode.devices[id].schedule.length, 4); assert.ok(mode.devices[id].schedule.every(s => s.id.startsWith(id) && s.time === '')); });
});
await test('initial HA states are unavailable, then sync reflects independent external changes', async () => {
  ids.forEach(id => assert.equal(store.getState().states[id].isAvailable, false));
  entityStates.set(devices.find(d => d.id === ids[0]).entityId, 'on');
  await store.getState().sync();
  assert.equal(store.getState().states[ids[0]].isOn, true);
  assert.equal(store.getState().states[ids[1]].isOn, false);
});
await test('independent controls call the existing switch service with only their own entity', async () => {
  calls = [];
  await store.getState().setDeviceState(ids[1], { isOn: true });
  assert.deepEqual(calls, [{ domain: 'switch', service: 'turn_on', data: { entity_id: devices.find(d => d.id === ids[1]).entityId } }]);
  assert.equal(store.getState().states[ids[0]].isOn, true);
});
await test('all-light controls include both channels and exclude fan/climate/heater', async () => {
  for (const isOn of [true, false]) {
    calls = [];
    await Promise.all(lightDeviceIds.map(id => store.getState().setDeviceState(id, { isOn })));
    assert.equal(calls.length, 12);
    assert.ok(calls.every(c => c.service === (isOn ? 'turn_on' : 'turn_off')));
    ids.forEach(id => assert.ok(calls.some(c => c.data.entity_id === devices.find(d => d.id === id).entityId)));
  }
});
await test('Shabbat channels edit and execute independently, once per action', async () => {
  const now = new Date(); const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  ids.forEach((id, i) => store.getState().setShabbatScheduleTime(id, `${id}-shabbat-${i + 1}`, time));
  assert.equal(store.getState().shabbatMode.devices[ids[1]].schedule[0].time, '');
  calls = [];
  await store.getState().runShabbatScheduler();
  assert.equal(calls.length, 2); assert.equal(calls[0].service, 'turn_on'); assert.equal(calls[1].service, 'turn_off');
  await store.getState().runShabbatScheduler(); assert.equal(calls.length, 2);
});
await test('missing, unknown and unavailable entities do not block healthy devices or display Off', async () => {
  const provider = app.createHomeAssistantProvider();
  entityStates.delete(devices.find(d => d.id === ids[0]).entityId);
  entityStates.set(devices.find(d => d.id === ids[1]).entityId, 'unknown');
  const states = await provider.getStates();
  ids.forEach(id => assert.equal(states[id].isAvailable, false));
  assert.equal(states.pergolaLight.isAvailable, true);
  store.setState({ states, pending: {} }); app.useLanguageStore.getState().setLanguage('en');
  // React SSR reads Zustand's initial snapshot (all HA devices unavailable, Hebrew).
  const html = renderToStaticMarkup(React.createElement(app.AreaDevicePanel, { selectedView: 'outdoor' }));
  assert.equal((html.match(/לא זמין תאורת קיר לבנים/g) ?? []).length, 2);
  assert.equal((html.match(/class="rwv-status-unavailable"/g) ?? []).length, 6);
  const shabbat = renderToStaticMarkup(React.createElement(app.ShabbatModePanel));
  assert.equal((shabbat.match(/class="rwv-status-unavailable"/g) ?? []).length, 15);
  calls = []; await store.getState().runShabbatScheduler(); assert.equal(calls.length, 0);
});
await test('All Devices renders 15 cards, Outdoor renders 6, both channels count as active lights', () => {
  const states = structuredClone(store.getState().states);
  devices.forEach(d => { states[d.id].isOn = false; states[d.id].isAvailable = true; });
  ids.forEach(id => states[id].isOn = true);
  store.setState({ states });
  for (const [selectedView, count] of [['outdoor', 6], ['allDevices', 15]]) {
    const html = renderToStaticMarkup(React.createElement(app.AreaDevicePanel, { selectedView }));
    assert.equal((html.match(/<article/g) ?? []).length, count);
    assert.ok(html.includes(translations.he.devices.stoneWallLight1.name) && html.includes(translations.he.devices.stoneWallLight2.name));
    assert.equal(lightDeviceIds.filter(id => store.getState().states[id].isAvailable && store.getState().states[id].isOn).length, 2);
  }
});
await test('background sync does not overwrite a newer channel command', async () => {
  const originalFetch = globalThis.fetch;
  let release;
  let intercept = true;
  globalThis.fetch = async (url, init) => {
    if (intercept && !init?.method) {
      intercept = false;
      const response = await originalFetch(url, init);
      return new Promise(resolve => { release = () => resolve(response); });
    }
    return originalFetch(url, init);
  };
  store.setState({ pending: {} });
  const syncing = store.getState().sync();
  while (!release) await new Promise(resolve => setImmediate(resolve));
  await store.getState().setDeviceState(ids[0], { isOn: true });
  release(); await syncing;
  assert.equal(store.getState().states[ids[0]].isOn, true);
  globalThis.fetch = originalFetch;
});
await test('failed synchronization marks states unavailable', async () => {
  fail = true; await store.getState().sync();
  ids.forEach(id => assert.equal(store.getState().states[id].isAvailable, false));
  assert.equal(store.getState().health.status, 'error');
});

await test('Shabbat command failures are reported as failed instead of successful', async () => {
  const id = ids[0];
  const now = new Date(); const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  store.setState({ states: { ...store.getState().states, [id]: { isAvailable: true, isOn: true } } });
  store.getState().setShabbatScheduleTime(id, `${id}-shabbat-4`, time);
  await store.getState().runShabbatScheduler();
  assert.equal(store.getState().shabbatExecution.perDevice[id], 'failed');
});
