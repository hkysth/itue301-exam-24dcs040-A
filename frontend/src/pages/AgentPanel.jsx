import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const TERMINAL = new Set(['delivered', 'cancelled']);

export default function AgentPanel() {
  const { token, role } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('parcels');
  const [hubs, setHubs] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [overview, setOverview] = useState(null);

  const [hubName, setHubName] = useState('');
  const [hubCity, setHubCity] = useState('');
  const [hubPincode, setHubPincode] = useState('');

  useEffect(() => {
    apiFetch('/hubs')
      .then((d) => setHubs(d.hubs || []))
      .catch(() => {});

    apiFetch('/parcels', { token })
      .then((d) => setParcels(d.parcels || []))
      .catch((err) => {
        if (err.status === 401) navigate('/');
      });

    if (role === 'admin') {
      apiFetch('/admin/overview', { token })
        .then((d) => setOverview(d))
        .catch(() => {});
    }
  }, [token, role, navigate]);

  const toggleHub = async (hubId) => {
    try {
      const data = await apiFetch(`/hubs/${hubId}`, { method: 'PATCH', token });
      setHubs((prev) => prev.map((h) => (h._id === data.hub._id ? data.hub : h)));
      showToast(`${data.hub.name} is now ${data.hub.isOperational ? 'Operational' : 'Offline'}`);
    } catch (err) {
      showToast(err.message || 'Failed to update hub', 'error');
    }
  };

  const advanceParcel = async (parcelId) => {
    try {
      const data = await apiFetch(`/parcels/${parcelId}/status`, {
        method: 'PATCH',
        token,
        body: {},
      });
      setParcels((prev) => prev.map((p) => (p._id === data.parcel._id ? data.parcel : p)));
      showToast(`Advanced ${data.parcel.trackingId} to ${data.parcel.status}`);
    } catch (err) {
      showToast(err.message || 'Unable to advance status', 'error');
    }
  };

  const createHub = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/hubs', {
        method: 'POST',
        token,
        body: { name: hubName, city: hubCity, pincode: hubPincode },
      });
      setHubs((prev) => [...prev, data.hub]);
      setHubName('');
      setHubCity('');
      setHubPincode('');
      showToast(`Created hub ${data.hub.name}`);
      if (role === 'admin') {
        apiFetch('/admin/overview', { token }).then(setOverview).catch(() => {});
      }
    } catch (err) {
      showToast(err.message || 'Unable to create hub', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Agent &amp; Operations Panel</h1>
          <p className="page-subtitle">Manage parcel status updates, hub availability, and system overview.</p>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          className={`tab-btn ${tab === 'parcels' ? 'active' : ''}`}
          onClick={() => setTab('parcels')}
        >
          Parcels ({parcels.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'hubs' ? 'active' : ''}`}
          onClick={() => setTab('hubs')}
        >
          Hubs ({hubs.length})
        </button>
        {role === 'admin' && (
          <button
            type="button"
            className={`tab-btn ${tab === 'admin' ? 'active' : ''}`}
            onClick={() => setTab('admin')}
          >
            Admin
          </button>
        )}
      </div>

      {tab === 'parcels' && (
        <div className="card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Parcel Status Updates</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Customer</th>
                  <th>Route</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {parcels.map((p) => (
                  <tr key={p._id}>
                    <td className="tracking-id">{p.trackingId}</td>
                    <td>{p.customerId?.name || '—'}</td>
                    <td>
                      {p.originHubId?.city || 'Hub'} → {p.destinationCity}
                    </td>
                    <td>
                      <span className="pill" style={{ background: 'var(--color-surface-alt)', border: '1px solid var(--color-border)' }}>
                        {p.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={TERMINAL.has(p.status)}
                        onClick={() => advanceParcel(p._id)}
                      >
                        Advance status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'hubs' && (
        <div className="card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Hub Operational Controls</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Hub</th>
                  <th>City</th>
                  <th>Pincode</th>
                  <th>Status</th>
                  <th>Toggle</th>
                </tr>
              </thead>
              <tbody>
                {hubs.map((hub) => (
                  <tr key={hub._id}>
                    <td>{hub.name}</td>
                    <td>{hub.city}</td>
                    <td>{hub.pincode}</td>
                    <td>{hub.isOperational ? 'Operational' : 'Offline'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        role="switch"
                        aria-checked={hub.isOperational}
                        onClick={() => toggleHub(hub._id)}
                      >
                        {hub.isOperational ? 'Set Offline' : 'Set Operational'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'admin' && role === 'admin' && (
        <div>
          {overview && (
            <div className="stat-grid">
              <div className="stat-card">
                <div>Total Hubs</div>
                <div className="stat-value">
                  {overview.hubs?.operational ?? 0} / {overview.hubs?.total ?? 0}
                </div>
                <small>Operational</small>
              </div>
              <div className="stat-card">
                <div>Customers</div>
                <div className="stat-value">{overview.usersByRole?.customer ?? 0}</div>
              </div>
              <div className="stat-card">
                <div>Agents &amp; Admins</div>
                <div className="stat-value">
                  {(overview.usersByRole?.agent ?? 0) + (overview.usersByRole?.admin ?? 0)}
                </div>
              </div>
              <div className="stat-card">
                <div>Active Booked</div>
                <div className="stat-value">{overview.parcelsByStatus?.booked ?? 0}</div>
              </div>
            </div>
          )}

          <form className="card" onSubmit={createHub}>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Create New Hub</h2>
            <div className="form-group">
              <label htmlFor="hubName">Hub Name</label>
              <input
                id="hubName"
                className="form-control"
                value={hubName}
                onChange={(e) => setHubName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="hubCity">City</label>
              <input
                id="hubCity"
                className="form-control"
                value={hubCity}
                onChange={(e) => setHubCity(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="hubPincode">6-Digit Pincode</label>
              <input
                id="hubPincode"
                className="form-control"
                pattern="\d{6}"
                value={hubPincode}
                onChange={(e) => setHubPincode(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-accent">
              Create Hub
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
