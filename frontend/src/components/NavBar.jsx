import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, customer, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to={token ? (role === 'agent' ? '/agent' : '/my-parcels') : '/'} className="nav-brand">
        SwiftParcel
      </Link>
      <div className="nav-links">
        {!token && (
          <Link to="/" className="nav-link">
            Login
          </Link>
        )}
        {token && role === 'customer' && (
          <>
            <Link to="/my-parcels" className="nav-link">
              My Parcels
            </Link>
            <Link to="/book" className="nav-link">
              Book Parcel
            </Link>
          </>
        )}
        {token && role === 'agent' && (
          <Link to="/agent" className="nav-link">
            Agent Panel
          </Link>
        )}
        {token && (
          <div className="nav-user">
            <span>
              {customer?.name} ({role})
            </span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
