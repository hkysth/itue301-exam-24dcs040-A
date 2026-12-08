import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;
const TERMINAL = new Set(['delivered', 'cancelled']);

export default function AgentPanel() {
  const { token } = useAuth();
  const [hubs, setHubs] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/hubs`)
      .then((r) => r.json())
      .then((d) => d.success && setHubs(d.hubs || []))
      .catch(() => {});

    fetch(`${API_URL}/parcels`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => d.success && setParcels(d.parcels || []))
      .catch(() => {});
  }, [token]);

  const toggleHub = async (hubId) => {
    setMessage('');
    const res = await fetch(`${API_URL}/hubs/${hubId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.hub) {
      setHubs((prev) => prev.map((h) => (h._id === data.hub._id ? data.hub : h)));
      setMessage(`Updated ${data.hub.name} operational status.`);
    }
  };

  const advanceParcel = async (parcelId) => {
    setMessage('');
    const res = await fetch(`${API_URL}/parcels/${parcelId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (res.ok && data.parcel) {
      setParcels((prev) => prev.map((p) => (p._id === data.parcel._id ? data.parcel : p)));
      setMessage(`Advanced ${data.parcel.trackingId} to ${data.parcel.status}.`);
    } else {
      setMessage(data.message || 'Unable to advance status.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Agent Operations Panel</h1>
      </div>

      {message && <div className="alert alert-success">{message}</div>}

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Hub Operational Controls</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hub</th>
                <th>City</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {hubs.map((hub) => (
                <tr key={hub._id}>
                  <td>{hub.name}</td>
                  <td>{hub.city}</td>
                  <td>{hub.isOperational ? 'Operational' : 'Offline'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => toggleHub(hub._id)}
                    >
                      Toggle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Parcel Status Updates</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tracking ID</th>
                <th>Destination</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {parcels.map((p) => (
                <tr key={p._id}>
                  <td className="tracking-id">{p.trackingId}</td>
                  <td>{p.destinationCity}</td>
                  <td>{p.status}</td>
                  <td>
                    {!TERMINAL.has(p.status) ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => advanceParcel(p._id)}
                      >
                        Advance Status
                      </button>
                    ) : (
                      <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>Final</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
