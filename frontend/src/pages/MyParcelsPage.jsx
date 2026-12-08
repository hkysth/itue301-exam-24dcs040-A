import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ParcelCard from '../components/ParcelCard';

const STATUS_OPTIONS = ['All', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const fetchParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/parcels/my', { token });
      setParcels(data.parcels || []);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError('Unable to load your parcels. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [token, logout, navigate]);

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  const handleCancel = async (trackingId) => {
    const target = parcels.find((p) => p.trackingId === trackingId);
    if (!target) return;

    try {
      const data = await apiFetch(`/parcels/${target._id}/cancel`, {
        method: 'PATCH',
        token,
      });
      setParcels((prev) => prev.map((p) => (p._id === data.parcel._id ? data.parcel : p)));
      showToast(`Cancelled ${trackingId}`);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      showToast(err.message || 'Unable to cancel parcel', 'error');
    }
  };

  // Derived summary counts & filtered list computed at render time
  const totalCount = parcels.length;
  const bookedCount = parcels.filter((p) => p.status === 'booked').length;
  const transitCount = parcels.filter((p) => p.status === 'in-transit').length;
  const deliveredCount = parcels.filter((p) => p.status === 'delivered').length;

  const visibleParcels =
    statusFilter === 'All' ? parcels : parcels.filter((p) => p.status === statusFilter);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Parcels</h1>
          <p className="page-subtitle">Track active shipments or cancel bookings prior to dispatch.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="statusFilter" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            Status:
          </label>
          <select
            id="statusFilter"
            className="form-control"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="chips">
        <span className="chip">Total: {totalCount}</span>
        <span className="chip">Booked: {bookedCount}</span>
        <span className="chip">In Transit: {transitCount}</span>
        <span className="chip">Delivered: {deliveredCount}</span>
      </div>

      <div aria-live="polite">
        {error && (
          <div className="alert alert-error">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={fetchParcels}>
              Retry
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div className="parcel-grid" aria-busy="true" aria-label="Loading parcels">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      )}

      {!loading && !error && visibleParcels.length === 0 && (
        <div className="card" style={{ textAlign: 'center' }}>
          <p style={{ marginBottom: '1rem', color: 'var(--color-muted)' }}>
            No parcels found for the selected filter.
          </p>
          <Link to="/book" className="btn btn-primary">
            Book a parcel
          </Link>
        </div>
      )}

      {!loading && !error && visibleParcels.length > 0 && (
        <div className="parcel-grid">
          {visibleParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
