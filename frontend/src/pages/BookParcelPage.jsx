import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

export default function BookParcelPage() {
  const { token } = useAuth();
  const [hubs, setHubs] = useState([]);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('2');
  const [serviceType, setServiceType] = useState('standard');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedTrackingId, setBookedTrackingId] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/hubs`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.hubs)) {
          const operational = data.hubs.filter((h) => h.isOperational);
          setHubs(operational);
          if (operational.length > 0) {
            setOriginHubId(operational[0]._id);
          }
        }
      })
      .catch(() => setError('Unable to load origin hubs.'));
  }, []);

  // Computed during render (never stored in state)
  const numericWeight = Number(weightKg) || 0;
  const estimate = Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedTrackingId('');
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/parcels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          originHubId,
          destinationCity,
          weightKg: Number(weightKg),
          serviceType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to book parcel');
        return;
      }

      setBookedTrackingId(data.parcel.trackingId);
      setDestinationCity('');
    } catch {
      setError('Network error while booking parcel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '560px', margin: '0 auto' }}>
      <h1 className="page-title" style={{ marginBottom: '1rem' }}>
        Book a Parcel
      </h1>

      {error && <div className="alert alert-error">{error}</div>}
      {bookedTrackingId && (
        <div className="alert alert-success">
          Parcel booked! Tracking ID: <strong>{bookedTrackingId}</strong>
        </div>
      )}

      <form onSubmit={handleSubmit}>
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
            <option value="standard">Standard</option>
            <option value="express">Express (1.5x)</option>
          </select>
        </div>

        <div className="estimate-box">Estimated charge: ₹{estimate}</div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Booking…' : 'Book Parcel'}
        </button>
      </form>
    </div>
  );
}
