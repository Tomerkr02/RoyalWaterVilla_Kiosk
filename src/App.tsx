import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bath,
  BedDouble,
  CalendarClock,
  Clock3,
  Fan,
  Gauge,
  Home,
  Lamp,
  Minus,
  Moon,
  Plus,
  Power,
  Snowflake,
  Sofa,
  Sun,
  ThermometerSun,
  Trees,
  Waves,
  Wifi
} from 'lucide-react';
import { devices as configuredDevices, lightDeviceIds } from './config/devices';
import blueWaterNightImage from './assets/images/royal-water-villa-blue-water-night-view-25.png';
import { useI18n, useLanguageStore } from './i18n/useLanguageStore';
import type { Language, Translation } from './i18n/translations';
import { useSmartHomeStore } from './store/useSmartHomeStore';
import type { ClimateFanMode, Device, DeviceArea, DeviceId, HvacMode } from './types/devices';

type AreaView = DeviceArea | 'allDevices';
type View = 'home' | 'shabbat' | AreaView;

const areaTabs: Array<{ id: AreaView; icon: typeof Home; deviceIds: DeviceId[] }> = [
  { id: 'salon', icon: Sofa },
  { id: 'outdoor', icon: Trees },
  { id: 'pool', icon: Waves },
  { id: 'bedroom', icon: BedDouble },
  { id: 'bathroom', icon: Bath },
  { id: 'allDevices', icon: Lamp }
].map((tab) => ({
  ...tab,
  id: tab.id as AreaView,
  deviceIds: configuredDevices.filter((device) => tab.id === 'allDevices' || device.area === tab.id).map((device) => device.id)
}));

const areaIcons: Record<DeviceArea, typeof Home> = {
  salon: Sofa,
  outdoor: Trees,
  pool: Waves,
  bedroom: BedDouble,
  bathroom: ThermometerSun
};

function providerLabel(status: string, t: Translation) {
  if (status === 'mock') return t.app.mockMode;
  if (status === 'connected') return t.app.connected;
  return t.app.error;
}

function useClock(language: Language) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const locale = language === 'he' ? 'he-IL' : language === 'fr' ? 'fr-FR' : 'en-US';
  return {
    time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(now),
    date: new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(now)
  };
}

function formatTime(timestamp: number | undefined, language: Language, fallback: string) {
  if (!timestamp) return fallback;
  const locale = language === 'he' ? 'he-IL' : language === 'fr' ? 'fr-FR' : 'en-US';
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(timestamp);
}

function shabbatStatusLabel(status: 'waiting' | 'success' | 'failed' | undefined, t: Translation) {
  if (status === 'success') return t.shabbat.statusDone;
  if (status === 'failed') return t.shabbat.statusFailed;
  return t.shabbat.statusWaiting;
}

function LanguageSwitcher() {
  const { language, t } = useI18n();
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const languages: Language[] = ['he', 'en', 'fr'];

  return (
    <div className="rwv-language" aria-label="Language">
      {languages.map((item) => (
        <button
          key={item}
          type="button"
          className={['rwv-language-button', language === item ? 'rwv-language-active' : ''].join(' ')}
          onClick={() => setLanguage(item)}
        >
          {item === 'he' ? '🇮🇱' : item === 'en' ? '🇺🇸' : '🇫🇷'}
          <span>{t.languageLabels[item]}</span>
        </button>
      ))}
    </div>
  );
}

function LogoMark({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="rwv-logo" onClick={onClick} aria-label="Royal Water Villa home">
      <div className="rwv-crown">♛</div>
      <div>
        <span>Royal</span>
        <span>Water Villa</span>
      </div>
    </button>
  );
}

function AreaTabs({ selectedView, setSelectedView }: { selectedView: View; setSelectedView: (view: View) => void }) {
  const { t } = useI18n();

  return (
    <nav className="rwv-area-tabs" aria-label="Area navigation">
      {areaTabs.map((item) => {
        const Icon = item.icon;
        const active = item.id === selectedView;
        return (
          <motion.button
            key={item.id}
            type="button"
            whileTap={{ scale: 0.96 }}
            className={['rwv-area-tab', active ? 'rwv-area-tab-active' : ''].join(' ')}
            onClick={() => setSelectedView(item.id)}
          >
            <Icon size={21} />
            <span>{t.dashboard.areas[item.id].label}</span>
          </motion.button>
        );
      })}
    </nav>
  );
}

function TopBar({ selectedView, setSelectedView }: { selectedView: View; setSelectedView: (view: View) => void }) {
  const { language, t } = useI18n();
  const health = useSmartHomeStore((store) => store.health);
  const clock = useClock(language);

  return (
    <header className="rwv-topbar">
      <LanguageSwitcher />
      <AreaTabs selectedView={selectedView} setSelectedView={setSelectedView} />
      <div className="rwv-clock">
        <Clock3 size={18} />
        <div>
          <strong>{clock.time}</strong>
          <span>{clock.date}</span>
        </div>
      </div>
      <div className={['rwv-provider-chip', `rwv-provider-${health.status}`].join(' ')}>
        <span />
        <strong>{providerLabel(health.status, t)}</strong>
      </div>
      <LogoMark onClick={() => setSelectedView('home')} />
    </header>
  );
}

function Toggle({ isOn, pending, disabled, onClick, label }: { isOn: boolean; pending?: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={disabled ? undefined : isOn}
      disabled={disabled}
      whileTap={{ scale: 0.92 }}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={['rwv-toggle', isOn ? 'rwv-toggle-on' : '', pending ? 'animate-pulse' : ''].join(' ')}
    >
      <span className="rwv-toggle-thumb" />
    </motion.button>
  );
}

function DeviceCard({ device }: { device: Device }) {
  const { language, t } = useI18n();
  const state = useSmartHomeStore((store) => store.states[device.id]);
  const pending = useSmartHomeStore((store) => store.pending[device.id]);
  const error = useSmartHomeStore((store) => store.error);
  const toggleDevice = useSmartHomeStore((store) => store.toggleDevice);
  const setFanSpeed = useSmartHomeStore((store) => store.setFanSpeed);
  const Icon = areaIcons[device.area] ?? Lamp;
  const copy = t.devices[device.id];

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.985 }}
      className={['rwv-device-card', state.isAvailable && state.isOn ? 'rwv-device-on' : '', pending ? 'rwv-device-syncing' : '', error ? 'rwv-device-error' : ''].join(' ')}
      onClick={() => { if (state.isAvailable) void toggleDevice(device.id); }}
    >
      <div className="rwv-device-top">
        <div className="rwv-device-icon">
          <Icon size={24} />
        </div>
        <Toggle
          isOn={state.isAvailable && state.isOn}
          disabled={!state.isAvailable}
          pending={pending}
          label={`${!state.isAvailable ? t.app.unavailable : state.isOn ? t.app.turnOff : t.app.turnOn} ${copy.name}`}
          onClick={() => { if (state.isAvailable) void toggleDevice(device.id); }}
        />
      </div>
      <h3>{copy.name}</h3>
      <p>{copy.subtitle}</p>
      <div className="rwv-device-status">
        <span className={!state.isAvailable ? 'rwv-status-unavailable' : pending ? 'rwv-status-syncing' : state.isOn ? 'rwv-status-on' : 'rwv-status-off'}>
          {!state.isAvailable ? t.app.unavailable : pending ? t.app.sending : state.isOn ? t.app.on : t.app.off}
        </span>
        <small>{pending ? t.app.synced : `${t.app.synced} ${formatTime(state.lastSyncedAt, language, t.app.notSynced)}`}</small>
      </div>
      {device.kind === 'fan' ? (
        <div className="rwv-fan-speed">
          {([0, 1, 2, 3] as const).map((speed) => (
            <button
              key={speed}
              type="button"
              disabled={!state.isAvailable}
              className={state.fanSpeed === speed ? 'active' : ''}
              onClick={(event) => {
                event.stopPropagation();
                void setFanSpeed(device.id, speed);
              }}
            >
              {speed === 0 ? t.app.fanOff : speed}
            </button>
          ))}
        </div>
      ) : null}
    </motion.article>
  );
}

const climateModes: HvacMode[] = ['cool', 'heat', 'auto', 'fan_only'];
const defaultClimateFanModes: ClimateFanMode[] = ['low', 'medium', 'high', 'auto'];

function formatHvacMode(mode: HvacMode | undefined, t: Translation) {
  return t.climate.modes[mode ?? 'auto'];
}

function formatClimateFanMode(mode: ClimateFanMode, t: Translation) {
  if (mode === 'low' || mode === 'medium' || mode === 'high' || mode === 'auto') {
    return t.climate.fanModes[mode];
  }

  return mode.replace(/_/g, ' ');
}

function ClimateCard({ device }: { device: Device }) {
  const { language, t } = useI18n();
  const state = useSmartHomeStore((store) => store.states[device.id]);
  const pending = useSmartHomeStore((store) => store.pending[device.id]);
  const setDeviceState = useSmartHomeStore((store) => store.setDeviceState);
  const setClimateTemperature = useSmartHomeStore((store) => store.setClimateTemperature);
  const setClimateMode = useSmartHomeStore((store) => store.setClimateMode);
  const setClimateFanMode = useSmartHomeStore((store) => store.setClimateFanMode);
  const copy = t.devices[device.id];
  const targetTemperature = state.targetTemperature ?? 24;
  const currentTemperature = state.currentTemperature ?? targetTemperature;
  const activeMode = state.hvacMode && state.hvacMode !== 'off' ? state.hvacMode : 'cool';
  const fanModes = state.availableFanModes?.length ? state.availableFanModes : defaultClimateFanModes;

  const changeTemperature = (delta: number) => {
    const nextTemperature = Math.min(30, Math.max(16, targetTemperature + delta));
    void setClimateTemperature(device.id, nextTemperature);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className={['rwv-climate-card', state.isOn ? 'rwv-climate-on' : '', pending ? 'rwv-device-syncing' : ''].join(' ')}
    >
      <div className="rwv-climate-top">
        <div className="rwv-device-icon rwv-climate-icon">
          <Snowflake size={25} />
        </div>
        <button
          type="button"
          className={['rwv-climate-power', state.isOn ? 'active' : ''].join(' ')}
          aria-label={`${!state.isAvailable ? t.app.unavailable : state.isOn ? t.app.turnOff : t.app.turnOn} ${copy.name}`}
          onClick={() => void setDeviceState(device.id, { isOn: !state.isOn, hvacMode: state.isOn ? 'off' : activeMode })}
        >
          <Power size={19} />
        </button>
      </div>

      <div className="rwv-climate-title">
        <div className="rwv-climate-name-row">
          <h3>{copy.name}</h3>
          {state.isOn ? <span>{t.climate.activeNow}</span> : null}
        </div>
        <p>{copy.subtitle}</p>
      </div>

      <div className="rwv-climate-readings">
        <div>
          <span>{t.climate.room}</span>
          <strong>{Math.round(currentTemperature)}°</strong>
        </div>
        <div>
          <span>{t.climate.target}</span>
          <strong>{Math.round(targetTemperature)}°</strong>
        </div>
        <div>
          <span>{t.climate.mode}</span>
          <strong>{formatHvacMode(state.hvacMode, t)}</strong>
        </div>
      </div>

      <div className="rwv-climate-controls">
        <button type="button" onClick={() => changeTemperature(-1)} aria-label="Lower target temperature">
          <Minus size={18} />
        </button>
        <strong>{Math.round(targetTemperature)}°</strong>
        <button type="button" onClick={() => changeTemperature(1)} aria-label="Raise target temperature">
          <Plus size={18} />
        </button>
      </div>

      <div className="rwv-climate-modes">
        {climateModes.map((mode) => (
          <button
            key={mode}
            type="button"
            className={activeMode === mode && state.isOn ? 'active' : ''}
            onClick={() => void setClimateMode(device.id, mode)}
          >
            {formatHvacMode(mode, t)}
          </button>
        ))}
      </div>

      <div className="rwv-climate-fan-modes">
        {fanModes.map((mode) => (
          <button
            key={mode}
            type="button"
            className={state.fanMode === mode ? 'active' : ''}
            onClick={() => void setClimateFanMode(device.id, mode)}
          >
            {formatClimateFanMode(mode, t)}
          </button>
        ))}
      </div>

      <div className="rwv-device-status">
        <span className={!state.isAvailable ? 'rwv-status-unavailable' : pending ? 'rwv-status-syncing' : state.isOn ? 'rwv-status-on' : 'rwv-status-off'}>
          {!state.isAvailable ? t.app.unavailable : pending ? t.app.sending : state.isOn ? t.app.on : t.app.off}
        </span>
        <small>{pending ? t.app.synced : `${t.app.synced} ${formatTime(state.lastSyncedAt, language, t.app.notSynced)}`}</small>
      </div>
    </motion.article>
  );
}

function SmartDeviceCard({ device }: { device: Device }) {
  if (device.kind === 'climate') {
    return <ClimateCard device={device} />;
  }

  return <DeviceCard device={device} />;
}

function HomeClimateStatus() {
  const { t } = useI18n();
  const state = useSmartHomeStore((store) => store.states.bedroomAc);
  const roomTemperature = Math.round(state.currentTemperature ?? state.targetTemperature ?? 24);
  const targetTemperature = Math.round(state.targetTemperature ?? 24);

  return (
    <div className={['rwv-home-climate-widget', state.isOn ? 'active' : ''].join(' ')}>
      <div>
        <span>🌡️</span>
        <strong>{roomTemperature}°</strong>
      </div>
      <div>
        <span>{state.isOn ? '❄️' : ''}</span>
        <strong>{state.isOn ? t.climate.activeNow : `${t.devices.bedroomAc.name} ${t.app.off}`}</strong>
      </div>
      {state.isOn ? (
        <>
          <div>
            <span>🎯</span>
            <strong>{t.climate.target} {targetTemperature}°</strong>
          </div>
          <div>
            <span />
            <strong>{formatHvacMode(state.hvacMode, t)}</strong>
          </div>
        </>
      ) : null}
    </div>
  );
}

function QuickActions() {
  const { t } = useI18n();
  const applyScene = useSmartHomeStore((store) => store.applyScene);
  const setDeviceState = useSmartHomeStore((store) => store.setDeviceState);

  const setAllLightsOff = () => {
    void Promise.all(lightDeviceIds.map((deviceId) => setDeviceState(deviceId, { isOn: false })));
  };

  const actions = [
    { label: t.dashboard.quickNight, icon: Moon, tone: 'purple', action: () => applyScene('sleep') },
    { label: t.dashboard.quickDay, icon: Sun, tone: 'amber', action: () => applyScene('arrival') },
    { label: t.dashboard.quickPool, icon: Waves, tone: 'cyan', action: () => applyScene('poolEvening') },
    { label: t.dashboard.quickAllLightsOff, icon: Power, tone: 'pink', action: setAllLightsOff }
  ];

  return (
    <div className="rwv-quick-panel">
      <h3>{t.dashboard.quickActions}</h3>
      <div className="rwv-quick-actions">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <motion.button key={item.label} type="button" whileTap={{ scale: 0.95 }} className={`rwv-quick-action rwv-quick-${item.tone}`} onClick={() => void item.action()}>
              <Icon size={25} />
              <span>{item.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function Hero() {
  const { t } = useI18n();
  return (
    <section className="rwv-hero">
      <img src={blueWaterNightImage} alt="" />
      <div className="rwv-hero-shade" />
      <div className="rwv-hero-content">
        <p>{t.dashboard.welcome}</p>
        <h1>{t.dashboard.heroTitle}</h1>
        <h2>{t.dashboard.heroSubtitle}</h2>
      </div>
      <QuickActions />
    </section>
  );
}

function ShabbatHomeCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const active = useSmartHomeStore((store) => store.shabbatMode.active);

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      className={['rwv-shabbat-home-card', active ? 'rwv-shabbat-active' : ''].join(' ')}
      onClick={onOpen}
    >
      <div className="rwv-shabbat-home-icon">
        <CalendarClock size={30} />
      </div>
      <div>
        <span>{t.shabbat.cardSubtitle}</span>
        <strong>{t.shabbat.title}</strong>
      </div>
      <div className={['rwv-shabbat-state-pill', active ? 'active' : ''].join(' ')}>
        {active ? t.shabbat.active : t.shabbat.inactive}
      </div>
    </motion.button>
  );
}

function HomeScreen({ openShabbat }: { openShabbat: () => void }) {
  return (
    <>
      <Hero />
      <HomeClimateStatus />
      <ShabbatHomeCard onOpen={openShabbat} />
    </>
  );
}

function AllLightsActions() {
  const { t } = useI18n();
  const setDeviceState = useSmartHomeStore((store) => store.setDeviceState);
  const setAllLights = (isOn: boolean) => {
    void Promise.all(lightDeviceIds.map((deviceId) => setDeviceState(deviceId, { isOn })));
  };

  return (
    <div className="rwv-all-light-actions">
      <motion.button type="button" whileTap={{ scale: 0.98 }} className="rwv-light-action rwv-all-on" onClick={() => setAllLights(true)}>
        <Sun size={22} />
        <strong>{t.dashboard.allLightsOn}</strong>
      </motion.button>
      <motion.button type="button" whileTap={{ scale: 0.98 }} className="rwv-light-action rwv-all-off" onClick={() => setAllLights(false)}>
        <Moon size={22} />
        <strong>{t.dashboard.allLightsOff}</strong>
      </motion.button>
    </div>
  );
}

function ShabbatModePanel() {
  const { language, t } = useI18n();
  const devices = useSmartHomeStore((store) => store.devices);
  const states = useSmartHomeStore((store) => store.states);
  const shabbatMode = useSmartHomeStore((store) => store.shabbatMode);
  const shabbatExecution = useSmartHomeStore((store) => store.shabbatExecution);
  const setShabbatModeActive = useSmartHomeStore((store) => store.setShabbatModeActive);
  const setShabbatScheduleTime = useSmartHomeStore((store) => store.setShabbatScheduleTime);

  return (
    <section className="rwv-shabbat-screen" aria-live="polite">
      <div className="rwv-shabbat-header">
        <div>
          <span>{t.shabbat.active}</span>
          <h2>{t.shabbat.title}</h2>
          <p>{t.shabbat.screenSubtitle}</p>
        </div>
        <button
          type="button"
          className={['rwv-shabbat-main-toggle', shabbatMode.active ? 'active' : ''].join(' ')}
          onClick={() => setShabbatModeActive(!shabbatMode.active)}
          aria-pressed={shabbatMode.active}
        >
          <span>{t.shabbat.mainToggle}</span>
          <strong>{shabbatMode.active ? t.shabbat.active : t.shabbat.inactive}</strong>
          <span className={['rwv-toggle', shabbatMode.active ? 'rwv-toggle-on' : ''].join(' ')} aria-hidden="true">
            <span className="rwv-toggle-thumb" />
          </span>
        </button>
      </div>

      <div className={['rwv-shabbat-note', shabbatMode.active ? 'active' : ''].join(' ')}>
        {shabbatMode.active ? t.shabbat.schedulesReady : t.shabbat.schedulesMuted}
      </div>

      <div className={['rwv-shabbat-runner-log', `status-${shabbatExecution.status}`].join(' ')}>
        <div>
          <span>{t.shabbat.lastAction}</span>
          <strong>{shabbatExecution.lastAction ?? shabbatStatusLabel(shabbatExecution.status, t)}</strong>
        </div>
        <div>
          <span>{t.shabbat.lastRun}</span>
          <strong>{formatTime(shabbatExecution.lastRunAt, language, t.shabbat.statusWaiting)}</strong>
        </div>
        <div className="rwv-shabbat-runner-status">
          {shabbatStatusLabel(shabbatExecution.status, t)}
        </div>
      </div>

      <div className="rwv-shabbat-device-grid">
        {devices.map((device) => {
          const deviceSchedule = shabbatMode.devices[device.id].schedule;
          const deviceState = states[device.id];
          const executionStatus = shabbatExecution.perDevice[device.id];
          return (
            <article key={device.id} className={['rwv-shabbat-device-card', !shabbatMode.active ? 'muted' : ''].join(' ')}>
              <div className="rwv-shabbat-device-head">
                <div>
                  <span>{t.dashboard.areas[device.area].label}</span>
                  <h3>{t.devices[device.id].name}</h3>
                </div>
                <div className="rwv-shabbat-card-statuses">
                  <div className={!deviceState.isAvailable ? 'rwv-status-unavailable' : deviceState.isOn ? 'rwv-status-on' : 'rwv-status-off'}>{!deviceState.isAvailable ? t.app.unavailable : deviceState.isOn ? t.app.on : t.app.off}</div>
                  <div className={['rwv-shabbat-execution-pill', `status-${executionStatus ?? 'waiting'}`].join(' ')}>
                    {shabbatStatusLabel(executionStatus, t)}
                  </div>
                </div>
              </div>
              <div className="rwv-shabbat-schedule-grid">
                {deviceSchedule.map((item) => (
                  <label key={item.id} className="rwv-shabbat-time-control">
                    <span>{item.type === 'on' ? t.shabbat.turnOn : t.shabbat.turnOff}</span>
                    <input
                      type="time"
                      value={item.time}
                      disabled={!shabbatMode.active}
                      aria-label={`${t.devices[device.id].name} ${item.type === 'on' ? t.shabbat.turnOn : t.shabbat.turnOff}`}
                      placeholder={t.shabbat.timePlaceholder}
                      onChange={(event) => setShabbatScheduleTime(device.id, item.id, event.target.value)}
                    />
                  </label>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AreaDevicePanel({ selectedView }: { selectedView: AreaView }) {
  const { t } = useI18n();
  const devices = useSmartHomeStore((store) => store.devices);
  const states = useSmartHomeStore((store) => store.states);
  const activeLights = lightDeviceIds.filter((id) => states[id].isAvailable && states[id].isOn).length;
  const selectedTab = areaTabs.find((tab) => tab.id === selectedView) ?? areaTabs[0];
  const visibleDevices = useMemo(() => devices.filter((device) => selectedTab.deviceIds.includes(device.id)), [devices, selectedTab.deviceIds]);

  return (
    <section className="rwv-devices-section" aria-live="polite">
      <div className="rwv-panel-heading">
        <div>
          <span>{t.dashboard.selectedArea}</span>
          <h2>{t.dashboard.areas[selectedView].label}</h2>
        </div>
        <div className="rwv-panel-count">{selectedTab.deviceIds.length} {t.dashboard.devicesCount}<br />{activeLights} {t.app.activeLights}</div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={selectedView} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {selectedView === 'allDevices' ? <AllLightsActions /> : null}
          <div className="rwv-device-grid">
            {visibleDevices.map((device) => (
              <SmartDeviceCard key={device.id} device={device} />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function BottomStatusCards() {
  const { t } = useI18n();
  const cards = [
    { icon: CalendarClock, title: t.dashboard.checkIn, lines: [t.dashboard.checkOut], className: 'rwv-status-green' },
    { icon: Wifi, title: 'Royal Water Villa', lines: [t.dashboard.wifiPassword], className: 'rwv-status-wifi' },
    { icon: Gauge, title: t.dashboard.systemOk, lines: [t.dashboard.systemNormal], className: 'rwv-status-neutral' }
  ];

  return (
    <footer className="rwv-bottom-status">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.title} className={`rwv-bottom-card ${card.className}`}>
            <Icon size={23} />
            <div>
              <strong>{card.title}</strong>
              {card.lines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </div>
          </div>
        );
      })}
    </footer>
  );
}

function DevDebugPanel() {
  const { t } = useI18n();
  const health = useSmartHomeStore((store) => store.health);
  const debug = useSmartHomeStore((store) => store.debug);
  if (!import.meta.env.DEV) return null;

  return (
    <aside className="debug-panel">
      <strong>{t.app.debugTitle}</strong>
      <span>{t.app.providerStatus}: {providerLabel(health.status, t)}</span>
      <span>{t.app.lastHaError}: {debug.lastHaError ?? t.app.none}</span>
      <span>{t.app.lastEntityAction}: {debug.lastEntityAction ?? t.app.none}</span>
    </aside>
  );
}

export function App() {
  const [selectedView, setSelectedView] = useState<View>('home');
  const sync = useSmartHomeStore((store) => store.sync);
  const runShabbatScheduler = useSmartHomeStore((store) => store.runShabbatScheduler);
  const { dir, t } = useI18n();

  useEffect(() => {
    void sync();
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    // The existing provider uses the REST proxy; refresh external changes while visible.
    const refreshId = window.setInterval(() => {
      if (document.visibilityState === 'visible') void sync();
    }, 5_000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      window.clearInterval(refreshId);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [sync]);

  useEffect(() => {
    void runShabbatScheduler();
    const id = window.setInterval(() => {
      void runShabbatScheduler();
    }, 20_000);
    return () => window.clearInterval(id);
  }, [runShabbatScheduler]);

  return (
    <div className="rwv-shell" dir={dir}>
      <TopBar selectedView={selectedView} setSelectedView={setSelectedView} />
      <main className={['rwv-dashboard', selectedView === 'home' ? 'rwv-dashboard-home' : 'rwv-dashboard-area'].join(' ')}>
        {selectedView === 'home' ? (
          <HomeScreen openShabbat={() => setSelectedView('shabbat')} />
        ) : selectedView === 'shabbat' ? (
          <ShabbatModePanel />
        ) : (
          <AreaDevicePanel selectedView={selectedView} />
        )}
      </main>
      <BottomStatusCards />
      <DevDebugPanel />
      <div className="rotate-hint">{t.app.rotateHint}</div>
    </div>
  );
}
