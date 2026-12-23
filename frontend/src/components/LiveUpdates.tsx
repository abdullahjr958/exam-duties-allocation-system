import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { BellRing, WifiOff, X } from 'lucide-react';
export function LiveUpdates() {
  const client = useQueryClient(); const [connected, setConnected] = useState(false); const [version, setVersion] = useState<number | null>(null);
  useEffect(() => {
    const socket = io({ withCredentials: true, transports: ['websocket'] });
    const refresh = () => void client.invalidateQueries({ predicate: q => typeof q.queryKey[0] === 'string' && (q.queryKey[0] === '/rosters/latest' || q.queryKey[0].startsWith('/rosters/versions')) });
    socket.on('connect', () => { setConnected(true); refresh(); });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('roster:published', (event: { versionId: string; version: number }, acknowledge?: () => void) => { setVersion(event.version); refresh(); acknowledge?.(); });
    return () => { socket.disconnect(); };
  }, [client]);
  return <><span className={`live-indicator ${connected ? '' : 'offline'}`} title={connected ? 'Connected for publication updates' : 'Live connection unavailable. Data refreshes when you return to this window or reconnect.'}>{connected ? <span className="status-dot" /> : <WifiOff size={13} />}{connected ? 'Live updates' : 'Reconnecting'}</span>{version !== null && <div className="live-toast" role="status"><BellRing size={20} /><div><strong>A new roster is available</strong><p>Version {version} is published. Your schedule has been refreshed.</p></div><button className="icon-button" aria-label="Dismiss publication notification" onClick={() => setVersion(null)}><X size={17} /></button></div>}</>;
}
