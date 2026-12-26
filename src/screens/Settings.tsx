import { useEffect, useState } from 'react';
import { MicStatus, Page } from '../components/ui';
import { mic, useMicState } from '../audio/engine';
import { bridge, canSponsor, resetProgress, setSettings, useStore } from '../store';

export function SettingsScreen() {
  const s = useStore().progress.settings;
  const micState = useMicState();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [sure, setSure] = useState(false);
  useEffect(() => { navigator.mediaDevices?.enumerateDevices().then((d) => setDevices(d.filter((x) => x.kind === 'audioinput' && x.deviceId))).catch(() => undefined); }, [micState]);
  const Toggle = ({ k, label, help }: { k: 'unlockAll' | 'headphones' | 'leftHanded'; label: string; help: string }) => (
    <label className="toggle"><input type="checkbox" checked={s[k]} onChange={(e) => setSettings({ [k]: e.target.checked })} /><span><strong>{label}</strong><small>{help}</small></span></label>
  );
  return (
    <Page title="Settings">
      <section className="panel">
        <h2>Microphone</h2>
        <MicStatus />
        <label className="field">Input<select value={s.deviceId} onChange={(e) => { setSettings({ deviceId: e.target.value }); mic.restart(); }}>
          <option value="">System default</option>{devices.filter((d) => d.deviceId !== 'default').map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
        </select></label>
        <label className="field">Sensitivity
          <input type="range" min={0.25} max={5} step={0.25} value={s.sensitivity} onChange={(e) => setSettings({ sensitivity: Number(e.target.value) })} />
          <small>Turn it up if quiet strums are missed. Turn it down if the meter says it hears you when you are not playing.</small>
        </label>
        <p className="hint">Sound is checked on this device and never recorded or sent anywhere.</p>
      </section>
      <section className="panel">
        <h2>Playing</h2>
        <Toggle k="headphones" label="I’m wearing headphones" help="Plays a backing guitar during songs. Leave this off on speakers, or the mic will hear the app instead of you." />
        <Toggle k="leftHanded" label="Left-handed diagrams" help="Mirrors every chord picture." />
        <Toggle k="unlockAll" label="Unlock the whole course" help="Skip ahead without finishing earlier frets." />
      </section>
      {canSponsor && <section className="panel">
        <h2>Support LibreGuitar</h2>
        <p>LibreGuitar is free, with no ads. If it helps you, you can chip in on GitHub. Nothing in the app is locked either way.</p>
        <button className="btn" onClick={() => void bridge.sponsor()}>Sponsor on GitHub</button>
      </section>}
      <section className="panel">
        <h2>Start over</h2>
        {sure ? <div className="row"><span>Erase all stars, lessons and practice time? Your songs stay.</span><button className="btn danger" onClick={() => { resetProgress(); setSure(false); }}>Erase progress</button><button className="btn" onClick={() => setSure(false)}>Keep it</button></div>
          : <button className="btn" onClick={() => setSure(true)}>Reset progress</button>}
      </section>
    </Page>
  );
}
