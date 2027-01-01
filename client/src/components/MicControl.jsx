import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Mic passthrough — captures the user's microphone and plays it back through
 * the speakers alongside the YouTube backing track (karaoke mode).
 *
 * Uses Web Audio so we get a volume control and low-latency monitoring.
 * Echo cancellation is off on purpose: this is for singing along to music,
 * not a voice call, and cancelling would fight the backing track.
 */
export default function MicControl({ onToast }) {
  const [enabled, setEnabled] = useState(false);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');

  const ctxRef = useRef(null);
  const streamRef = useRef(null);
  const gainRef = useRef(null);
  const mountedRef = useRef(true);
  const deviceIdRef = useRef('');

  deviceIdRef.current = deviceId;

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all
        .filter((d) => d.kind === 'audioinput')
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      if (!mountedRef.current) return;
      setDevices(mics);
      setDeviceId((current) => {
        if (current && mics.some((m) => m.deviceId === current)) return current;
        return mics[0]?.deviceId || '';
      });
    } catch {
      // ignore — device listing is best-effort
    }
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (gainRef.current) {
      try {
        gainRef.current.disconnect();
      } catch {
        // ignore
      }
      gainRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    if (mountedRef.current) {
      setEnabled(false);
      setStarting(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    refreshDevices();
    const onChange = () => refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', onChange);
    return () => {
      mountedRef.current = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', onChange);
      stop();
    };
  }, [refreshDevices, stop]);

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume;
  }, [volume]);

  const start = async (chosenId = deviceIdRef.current) => {
    if (starting || enabled) return;
    setStarting(true);
    setError('');

    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Microphone is not supported in this browser.';
      setError(msg);
      onToast?.(msg, 'error');
      setStarting(false);
      return;
    }

    try {
      const audio = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      };
      if (chosenId) audio.deviceId = { exact: chosenId };

      const stream = await navigator.mediaDevices.getUserMedia({ audio });

      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);

      // Resume in case the browser created it suspended.
      if (ctx.state === 'suspended') await ctx.resume();

      ctxRef.current = ctx;
      streamRef.current = stream;
      gainRef.current = gain;

      // Permission granted → labels become readable; refresh the list.
      refreshDevices();

      // If the user revokes permission or the device is unplugged, clean up.
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', stop, { once: true });
      });

      setEnabled(true);
      onToast?.('Microphone on — your voice will play with the music 🎤');
    } catch (err) {
      stop();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      const msg = denied
        ? 'Microphone permission was denied. Allow mic access and try again.'
        : 'Could not access the microphone.';
      setError(msg);
      onToast?.(msg, 'error');
    } finally {
      if (mountedRef.current) setStarting(false);
    }
  };

  const toggle = () => {
    if (enabled) stop();
    else start();
  };

  const onDeviceChange = (event) => {
    const nextId = event.target.value;
    setDeviceId(nextId);
    // If already live, switch the active mic to the new source.
    if (enabled) {
      stop();
      // start after stop so refs are clean
      setTimeout(() => start(nextId), 0);
    }
  };

  return (
    <div className={`mic-control ${enabled ? 'on' : ''}`}>
      {devices.length > 0 && (
        <select
          className="mic-select"
          value={deviceId}
          onChange={onDeviceChange}
          aria-label="Microphone source"
          title="Choose microphone"
        >
          {devices.map((d) => (
            <option key={d.deviceId || d.label} value={d.deviceId}>
              {d.label}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        className={`btn mic-toggle ${enabled ? 'btn-pink' : 'btn-ghost'}`}
        onClick={toggle}
        disabled={starting}
        aria-pressed={enabled}
        title={enabled ? 'Turn microphone off' : 'Turn microphone on'}
      >
        {starting ? '…' : enabled ? '🎙 Mic on' : '🎙 Mic off'}
      </button>

      {enabled && (
        <label className="mic-volume" aria-label="Microphone volume">
          <span className="mic-volume-label">Mic</span>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
          />
          <span className="mic-volume-value">{Math.round(volume * 100)}%</span>
        </label>
      )}

      {error && <span className="mic-error">{error}</span>}
    </div>
  );
}
