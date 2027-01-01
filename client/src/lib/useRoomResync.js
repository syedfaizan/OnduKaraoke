import { useEffect } from 'react';
import { apiUrl } from './config.js';
import { socket } from './realtime.js';

/**
 * Safety net for missed realtime broadcasts.
 *
 * The WebSocket is authoritative while healthy, but a half-open connection or
 * a dropped `room:state` message can leave a screen stale. Every so often (and
 * on tab focus / coming back online) we fetch the full room snapshot over
 * HTTP and apply it — unless a WebSocket update arrived just now.
 */
export function useRoomResync({ roomCode, onState, enabled = true }) {
  useEffect(() => {
    if (!roomCode || !enabled) return undefined;

    let lastWsAt = Date.now();
    let active = true;
    const onWsState = () => {
      lastWsAt = Date.now();
    };
    socket.on('room:state', onWsState);

    const sync = async () => {
      if (!active || Date.now() - lastWsAt < 6000) return;
      try {
        const response = await fetch(
          apiUrl(`/api/room-state?code=${encodeURIComponent(roomCode)}`),
          { cache: 'no-store' },
        );
        if (!response.ok) return;
        const next = await response.json();
        // A WebSocket update landed while the request was in flight → let it win.
        if (active && Date.now() - lastWsAt >= 6000) onState(next);
      } catch {
        // Offline — the heartbeat will reconnect.
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    const onOnline = () => sync();

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(sync, 10000);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      socket.off('room:state', onWsState);
    };
  }, [roomCode, onState, enabled]);
}
