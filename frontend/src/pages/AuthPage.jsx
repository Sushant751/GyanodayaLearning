import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const { login, register, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const loggedIn =
        mode === 'login'
          ? await login(email, password)
          : await register(fullName, email, password, 'Student');
      navigate(loggedIn.role === 'Admin' ? '/admin?tab=dashboard' : '/my-learning');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please check your credentials.');
    }
  };

  return (
    <div className="container" style={{ padding: '48px 24px', maxWidth: 460 }}>
      <div className="card" style={{ padding: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img
            src="/logo.jpg"
            alt="Gyanodaya Learning"
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              objectFit: 'cover',
              margin: '0 auto 12px',
              display: 'block',
              border: '2.5px solid rgba(255,255,255,0.6)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
            }}
          />
          <h2>{mode === 'login' ? 'Sign In to Gyanodaya Learning' : 'Create Student Account'}</h2>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginTop: 4 }}>
            {mode === 'login'
              ? 'Enter your email and password to continue.'
              : 'Register as a student to access courses and mock tests.'}
          </p>
        </div>

        {error && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.18)',
              color: '#fecaca',
              border: '1px solid rgba(248, 113, 113, 0.45)',
              padding: '10px 14px',
              borderRadius: 10,
              marginBottom: 16,
              fontSize: '0.86rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                className="text-input"
                type="text"
                required
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label>{mode === 'login' ? 'Username or Email' : 'Email Address'}</label>
            <input
              className="text-input"
              type={mode === 'login' ? 'text' : 'email'}
              required
              placeholder={mode === 'login' ? 'admin or you@example.com' : 'you@example.com'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              className="text-input"
              type="password"
              required
              minLength={6}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Sign Up'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.88rem', color: '#94a3b8' }}>
          {mode === 'login' ? (
            <>
              New student?{' '}
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700 }}
                onClick={() => setMode('register')}
              >
                Create Account
              </button>
            </>
          ) : (
            <>
              Already registered?{' '}
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700 }}
                onClick={() => setMode('login')}
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
