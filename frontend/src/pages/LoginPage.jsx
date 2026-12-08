import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api';
import { ROLE_HOME, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const PORTALS = [
  { id: 'customer', label: 'Customer', demoEmail: 'customer@swiftparcel.com', demoPass: 'Customer@123' },
  { id: 'agent', label: 'Delivery Agent', demoEmail: 'agent@swiftparcel.com', demoPass: 'Agent@123' },
  { id: 'admin', label: 'Admin', demoEmail: 'admin@swiftparcel.com', demoPass: 'Admin@123' },
];

export default function LoginPage() {
  const [portal, setPortal] = useState('customer');
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const currentPortal = PORTALS.find((p) => p.id === portal);

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal);
    setIsRegister(false);
    setError('');
  };

  const fillDemo = () => {
    setEmail(currentPortal.demoEmail);
    setPassword(currentPortal.demoPass);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister && portal === 'customer') {
        await apiFetch('/auth/register', {
          method: 'POST',
          body: { name, email, password, phone },
        });
      }

      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password, portal },
      });

      login(data.token, data.customer);
      showToast(`Signed in as ${data.customer.role}`);
      navigate(ROLE_HOME[data.customer.role] || '/my-parcels');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split">
      <section className="brand-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="3" stroke="#ffffff" strokeWidth="2" />
            <path d="M2 9h20M9 4v16" stroke="#f59e0b" strokeWidth="2.2" />
          </svg>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>SwiftParcel</h1>
            <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>Fast, transparent parcel logistics</p>
          </div>
        </div>
        <p style={{ opacity: 0.92 }}>
          Book shipments across operational hubs, track real-time delivery stages, and manage hub capacity.
        </p>
        <ul className="brand-features">
          <li>✓ Instant transparent pricing with Express 1.5x option</li>
          <li>✓ Live 4-step parcel tracking &amp; instant booking cancellation</li>
          <li>✓ Role-isolated portals for Customers, Agents, and Admins</li>
        </ul>
      </section>

      <section className="card">
        <div className="tabs" role="tablist" aria-label="Sign in portal">
          {PORTALS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={portal === tab.id}
              className={`tab-btn ${portal === tab.id ? 'active' : ''}`}
              onClick={() => switchPortal(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          {isRegister ? 'Create Customer Account' : `${currentPortal.label} Sign In`}
        </h2>

        <div aria-live="polite">
          {error && <div className="alert alert-error">{error}</div>}
        </div>

        <form onSubmit={handleSubmit}>
          {isRegister && portal === 'customer' && (
            <>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  className="form-control"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
              {loading ? 'Signing in…' : isRegister ? 'Register & Sign In' : 'Sign In'}
            </button>
            {!isRegister && (
              <button type="button" className="btn btn-outline" onClick={fillDemo}>
                Use demo credentials
              </button>
            )}
          </div>
        </form>

        {portal === 'customer' && (
          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setIsRegister((prev) => !prev);
                setError('');
              }}
            >
              {isRegister ? 'Already have an account? Sign In' : 'New customer? Register here'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
