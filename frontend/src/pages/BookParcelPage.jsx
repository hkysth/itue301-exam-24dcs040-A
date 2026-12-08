import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function BookParcelPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('2');
  const [serviceType, setServiceType] = useState('standard');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);

  useEffect(() => {
    apiFetch('/hubs')
      .then((data) => {
        const operational = (data.hubs || []).filter((h) => h.isOperational);
        setHubs(operational);
        if (operational.length > 0) {
          setOriginHubId(operational[0]._id);
        }
      })
      .catch(() => setError('Unable to load operational hubs.'));
  }, []);

  // Computed during render as plain consts (never stored in state)
  const numericWeight = Number(weightKg) || 0;
  const baseSubtotal = 50 + 20 * numericWeight;
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  const estimate = Math.round(baseSubtotal * multiplier);
  const isValid = Boolean(originHubId && destinationCity.trim() && numericWeight >= 0.1 && numericWeight <= 30);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedParcel(null);
    setSubmitting(true);

    try {
      const data = await apiFetch('/parcels', {
        method: 'POST',
        token,
        body: {
          originHubId,
          destinationCity,
          weightKg: Number(weightKg),
          serviceType,
        },
      });
      setBookedParcel(data.parcel);
      setDestinationCity('');
      showToast(`Booked ${data.parcel.trackingId}`);
    } catch (err) {
      if (err.status === 401) {
        navigate('/');
        return;
      }
      setError(err.message || 'Failed to book parcel');
    } finally {
      setSubmitting(false);
    }
  };

  const copyTrackingId = async () => {
    if (!bookedParcel) return;
    await navigator.clipboard?.writeText(bookedParcel.trackingId);
    showToast('Tracking ID copied');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book a Parcel</h1>
          <p className="page-subtitle">Select an operational origin hub and review live pricing before dispatch.</p>
        </div>
      </div>

      <div aria-live="polite">
        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {bookedParcel && (
        <div className="alert alert-success">
          <div>
            Parcel booked! Tracking ID: <strong className="tracking-id">{bookedParcel.trackingId}</strong>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={copyTrackingId}>
              Copy ID
            </button>
            <Link to="/my-parcels" className="btn btn-primary btn-sm">
              View My Parcels
            </Link>
          </div>
        </div>
      )}

      <div className="book-grid">
        <form className="card" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="originHub">Origin Hub (Operational Only)</label>
            <select
              id="originHub"
              className="form-control"
              value={originHubId}
              onChange={(e) => setOriginHubId(e.target.value)}
              required
            >
              {hubs.map((hub) => (
                <option key={hub._id} value={hub._id}>
                  {hub.name} — {hub.city} ({hub.pincode})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="destinationCity">Destination City</label>
            <input
              id="destinationCity"
              className="form-control"
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              placeholder="e.g. Mumbai"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="weightKg">Weight (kg, 0.1 – 30)</label>
            <input
              id="weightKg"
              type="number"
              step="0.1"
              min="0.1"
              max="30"
              className="form-control"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="serviceType">Service Type</label>
            <select
              id="serviceType"
              className="form-control"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
            >
              <option value="standard">Standard (1.0x)</option>
              <option value="express">Express (1.5x)</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting || !isValid}>
            {submitting ? 'Booking…' : 'Confirm & Book Parcel'}
          </button>
        </form>

        <aside className="card summary-card">
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Fare Summary</h2>
          <div className="estimate-box">
            <div style={{ fontSize: '0.88rem', color: 'var(--color-muted)' }}>
              Base ₹50 + (₹20 × {numericWeight} kg) = ₹{Math.round(baseSubtotal)}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--color-muted)', marginTop: '0.25rem' }}>
              Service multiplier: ×{multiplier} ({serviceType})
            </div>
            <div className="estimate-total">Estimated charge: ₹{estimate}</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
