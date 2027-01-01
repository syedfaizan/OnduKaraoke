import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Mic passthrough — captures the user's microphone and plays it back through
 * the speakers alongside the YouTube backing track (karaoke mode).
 *
 * Uses Web Audio so we get a volume control and low-latency monitoring.
 * Echo cancellation is off on purpose: this is for singing along to music,
 * not a voice call, and cancelling would fight the backing track.
 *
 * Browsers hide mic names until permission is granted, so "Choose mic" asks
 * for mic access *without* turning on passthrough — the host can pick the
 * exact source first, then press "Mic off" to start singing.
 */
export default function MicControl({ onToast }) {
  const [enabled, setEnabled] = useState(false);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [listing, setListing] = useState(false);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [named, setNamed] = useState(false);

  const ctxRef = useRef(null);
  const streamRef = useRef(null);
  const gainRef = useRef(null);
  const mountedRef = useRef(true);
  const enabledRef = useRef(false);
  const startingRef = useRef(false);
  const deviceIdRef = useRef('');

  deviceIdRef.current = deviceId;

  const describeError = (err) => {
    const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
    return denied
      ? 'Microphone permission was denied. Allow mic access and try again.'
      : 'Could not access the microphone.';
  };

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all
        .filter((d) => d.kind === 'audioinput')
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
          named: Boolean(d.label),
        }));
      if (!mountedRef.current) return;
      setDevices(mics);
      setNamed(mics.some((m) => m.named));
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
    enabledRef.current = false;
    startingRef.current = false;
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

  /** Grant mic permission and reveal real device names without playing audio. */
  const listMics = async () => {
    if (listing || named) return;
    setListing(true);
    setError('');

    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Microphone selection is not supported in this browser.';
      setError(msg);
      onToast?.(msg, 'error');
      setListing(false);
      return;
    }

    let probe = null;
    try {
      probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      await refreshDevices();
      onToast?.('Pick your microphone, then turn the mic on 🎤');
    } catch (err) {
      const msg = describeError(err);
      setError(msg);
      onToast?.(msg, 'error');
    } finally {
      probe?.getTracks().forEach((track) => track.stop());
      if (mountedRef.current) setListing(false);
    }
  };

  const start = async (chosenId = deviceIdRef.current) => {
    if (startingRef.current || enabledRef.current) return;
    startingRef.current = true;
    if (mountedRef.current) {
      setStarting(true);
      setError('');
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Microphone is not supported in this browser.';
      if (mountedRef.current) setError(msg);
      onToast?.(msg, 'error');
      startingRef.current = false;
      if (mountedRef.current) setStarting(false);
      return;
    }

    try {
      const audio = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      };
      if (chosenId && named) audio.deviceId = { exact: chosenId };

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
      enabledRef.current = true;

      // Permission granted → labels become readable; refresh the list.
      refreshDevices();

      // If the user revokes permission or the device is unplugged, clean up.
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener('ended', stop, { once: true });
      });

      if (mountedRef.current) setEnabled(true);
      onToast?.('Microphone on — your voice will play with the music 🎤');
    } catch (err) {
      stop();
      const msg = describeError(err);
      if (mountedRef.current) setError(msg);
      onToast?.(msg, 'error');
    } finally {
      startingRef.current = false;
      if (mountedRef.current) setStarting(false);
    }
  };

  const toggle = () => {
    if (enabledRef.current) stop();
    else start();
  };

  const onDeviceChange = (event) => {
    const nextId = event.target.value;
    setDeviceId(nextId);
    deviceIdRef.current = nextId;
    // If already live, switch the active mic to the new source.
    if (enabledRef.current) {
      stop();
      start(nextId);
    }
  };

  return (
    <div className={`mic-control ${enabled ? 'on' : ''}`}>
      {named && devices.length > 0 ? (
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
      ) : (
        <button
          type="button"
          className="btn btn-ghost mic-list"
          onClick={listMics}
          disabled={listing}
          title="Allow mic access to see device names without turning on playback"
        >
          {listing ? '…' : '🎛 Choose mic'}
        </button>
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
