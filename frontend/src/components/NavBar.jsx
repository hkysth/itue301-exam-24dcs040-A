import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLE_HOME, useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, customer, role, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to={token ? ROLE_HOME[role] || '/' : '/'} className="nav-brand" onClick={() => setMenuOpen(false)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
          <path d="M2 9h20M9 4v16" stroke="#d97706" strokeWidth="2" />
        </svg>
        SwiftParcel
      </Link>

      <button
        type="button"
        className="nav-toggle"
        aria-label="Toggle navigation menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
      >
        ☰
      </button>

      <div className={`nav-links ${menuOpen ? 'open' : ''}`}>
        {!token && (
          <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>
            Sign In
          </Link>
        )}
        {token && role === 'customer' && (
          <>
            <Link to="/my-parcels" className="nav-link" onClick={() => setMenuOpen(false)}>
              My Parcels
            </Link>
            <Link to="/book" className="nav-link" onClick={() => setMenuOpen(false)}>
              Book Parcel
            </Link>
          </>
        )}
        {token && (role === 'agent' || role === 'admin') && (
          <Link to="/agent" className="nav-link" onClick={() => setMenuOpen(false)}>
            Agent Panel
          </Link>
        )}
        {token && (
          <div className="nav-user">
            <span>{customer?.name}</span>
            <span className="role-badge">{role}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
