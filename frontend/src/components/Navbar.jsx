import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onToggleSidebar, availability = {} }) {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e) => {
    e.preventDefault();
    const base = user ? '/explore' : '/';
    navigate(`${base}?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner" style={{ maxWidth: user ? '100%' : '1220px', padding: '0 20px' }}>
        {user && (
          <button
            type="button"
            className="menu-toggle-btn"
            onClick={onToggleSidebar}
            aria-label="Open side menu"
          >
            <Menu size={20} />
          </button>
        )}

        <Link
          to={user?.role === 'Admin' ? '/admin?tab=dashboard' : user ? '/my-learning' : '/'}
          className="logo brand-font"
        >
          <img
            src="/logo.jpg"
            alt="Gyanodaya Learning"
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '2px solid rgba(255, 255, 255, 0.55)',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            }}
          />
          <span>Gyanodaya Learning</span>
        </Link>

        {(!user || user.role !== 'Admin') && (
          <form className="nav-search" onSubmit={handleSearch}>
            <Search size={16} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search courses or mock tests..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </form>
        )}

        <nav className="nav-links">
          {!user ? (
            /* Top Menu on Landing Page (before login) */
            <>
              <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>
                Home
              </Link>
              {availability.hasMocks && (
                <Link
                  to="/mock-tests"
                  className={`nav-link ${location.pathname.startsWith('/mock-tests') ? 'active' : ''}`}
                >
                  Mock Tests
                </Link>
              )}
              <Link
                to="/verify"
                className={`nav-link ${location.pathname.startsWith('/verify') ? 'active' : ''}`}
              >
                Verify Cert
              </Link>
              <Link to="/auth" className="btn btn-outline btn-sm">
                Log in
              </Link>
              <Link to="/auth?mode=register" className="btn btn-primary btn-sm">
                Sign up
              </Link>
            </>
          ) : (
            <>
              <span className="badge badge-purple">{user.role}</span>
              <span style={{ fontSize: '0.86rem', color: '#e2e8f0', fontWeight: 600 }}>
                {user.fullName}
              </span>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                title="Sign Out"
              >
                <LogOut size={14} /> Logout
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
