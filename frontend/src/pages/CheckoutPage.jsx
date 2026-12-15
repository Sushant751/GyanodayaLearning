import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  CreditCard,
  ShieldCheck,
  BookOpen,
  FileCheck2,
  UserPlus,
  LogIn,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import { startRazorpayCheckout } from '../services/razorpay';
import { useAuth } from '../context/AuthContext';

export default function CheckoutPage() {
  const { itemType, itemId } = useParams(); // itemType: 'Course' | 'MockTest'
  const navigate = useNavigate();
  const { user, login, register, refreshProfile } = useAuth();

  const [item, setItem] = useState(null);
  const [alreadyOwned, setAlreadyOwned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authTab, setAuthTab] = useState('register'); // 'register' | 'login'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const isCourse = itemType?.toLowerCase() === 'course';
  const normalizedType = isCourse ? 'Course' : 'MockTest';

  const checkOwnership = async () => {
    if (isCourse) {
      const { data } = await api.get(`/courses/${itemId}`);
      setItem(data.course || null);
      return Boolean(data.isEnrolled);
    } else {
      const { data } = await api.get('/mocktests');
      const found = data.find((m) => String(m.id) === String(itemId)) || null;
      setItem(found);
      return Boolean(found?.isUnlocked);
    }
  };

  useEffect(() => {
    setLoading(true);
    checkOwnership()
      .then((owned) => {
        setAlreadyOwned(owned);
      })
      .catch(() => setItem(null))
      .finally(() => setLoading(false));
  }, [itemType, itemId, user]);

  const launchPayment = async (activeUser) => {
    const price = Number(item?.price || 0);
    if (price <= 0) {
      if (isCourse) {
        await api.post(`/learning/enroll/${itemId}`);
        navigate(`/learn/${itemId}`);
      } else {
        navigate(`/mock-tests/${itemId}/attempt`);
      }
      return;
    }

    await startRazorpayCheckout({
      itemType: normalizedType,
      itemId: Number(itemId),
      user: activeUser,
      onSuccess: async () => {
        setProcessing(false);
        await refreshProfile();
        if (isCourse) navigate(`/learn/${itemId}`);
        else navigate(`/mock-tests/${itemId}/attempt`);
      },
      onError: (msg) => {
        setProcessing(false);
        setError(msg);
      },
    });
  };

  const handleAuthAndPay = async (e) => {
    e.preventDefault();
    setError('');
    setProcessing(true);

    try {
      let activeUser = user;
      if (!activeUser) {
        if (authTab === 'register') {
          activeUser = await register(fullName.trim(), email.trim(), password, 'Student');
        } else {
          activeUser = await login(email.trim(), password);
        }
      }

      // Re-check ownership after login so already-enrolled students go straight to their course/mock!
      const owned = await checkOwnership();
      if (owned) {
        setProcessing(false);
        setAlreadyOwned(true);
        if (isCourse) navigate(`/learn/${itemId}`);
        else navigate(`/mock-tests/${itemId}/attempt`);
        return;
      }

      await launchPayment(activeUser);
    } catch (err) {
      setProcessing(false);
      setError(err.response?.data?.message || 'Authentication failed. Please check your details.');
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center', color: '#cbd5e1' }}>
        Loading checkout...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center' }}>
        <div className="card" style={{ maxWidth: 460, margin: '0 auto', padding: 32 }}>
          <h2 style={{ marginBottom: 10 }}>Item Not Found</h2>
          <Link to="/" className="btn btn-primary">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const price = Number(item.price || 0);

  return (
    <div className="container" style={{ padding: '28px 22px 56px', maxWidth: 980 }}>
      <Link
        to={isCourse ? `/courses/${itemId}` : '/mock-tests'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: '#38bdf8',
          fontWeight: 700,
          fontSize: '0.88rem',
          marginBottom: 18,
        }}
      >
        <ArrowLeft size={15} /> Back
      </Link>

      <div className="split-landing" style={{ gridTemplateColumns: '1fr 1.15fr' }}>
        {/* LEFT: Order Summary */}
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <span className="badge badge-purple" style={{ alignSelf: 'flex-start' }}>
            {isCourse ? (
              <>
                <BookOpen size={12} /> {item.contentType === 'CourseWithCertification' ? 'Certification Course' : 'Completion Course'}
              </>
            ) : (
              <>
                <FileCheck2 size={12} /> CBT Mock Test
              </>
            )}
          </span>

          {isCourse && item.thumbnailUrl && (
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 12, border: '1px solid rgba(255,255,255,0.2)' }}
            />
          )}

          <h2 style={{ fontSize: '1.25rem', lineHeight: 1.35 }}>{item.title}</h2>
          <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
            {item.subtitle || item.description}
          </p>

          <div
            style={{
              borderTop: '1px solid rgba(255,255,255,0.16)',
              paddingTop: 14,
              marginTop: 4,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            }}
          >
            <span style={{ color: '#94a3b8', fontWeight: 600 }}>Total Payable</span>
            <strong style={{ fontSize: '1.65rem', color: '#34d399' }}>
              {price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}
            </strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#94a3b8' }}>
            <ShieldCheck size={16} color="#34d399" /> Secured by Razorpay 256-bit Encrypted Checkout
          </div>
        </div>

        {/* RIGHT: Registration / Login & Payment */}
        <div className="card" style={{ padding: 28 }}>
          <h1 style={{ fontSize: '1.4rem', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CreditCard size={21} color="#38bdf8" /> Complete Registration &amp; Payment
          </h1>
          <p style={{ fontSize: '0.86rem', color: '#94a3b8', marginBottom: 18 }}>
            {user
              ? 'You are signed in. Review your details and proceed to Razorpay.'
              : 'New student? Enter your registration details below, or switch to Login if already registered.'}
          </p>

          {error && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.18)',
                color: '#fecaca',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                padding: '10px 14px',
                borderRadius: 10,
                marginBottom: 16,
                fontSize: '0.85rem',
              }}
            >
              {error}
            </div>
          )}

          {alreadyOwned && user ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  borderRadius: 12,
                  padding: 16,
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6ee7b7', fontWeight: 800 }}>
                  <CheckCircle2 size={18} /> You already have active access!
                </div>
                <p style={{ fontSize: '0.86rem', color: '#e2e8f0' }}>
                  No payment is required. Click below to start learning right away.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
                onClick={() => navigate(isCourse ? `/learn/${itemId}` : `/mock-tests/${itemId}/attempt`)}
              >
                {isCourse ? 'Go to Course Player →' : 'Start Mock Test →'}
              </button>
            </div>
          ) : user ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.14)',
                  border: '1px solid rgba(52, 211, 153, 0.4)',
                  borderRadius: 12,
                  padding: 14,
                  display: 'grid',
                  gap: 6,
                  fontSize: '0.9rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6ee7b7', fontWeight: 700 }}>
                  <CheckCircle2 size={16} /> Logged in Student
                </div>
                <div><strong>Name:</strong> {user.fullName}</div>
                <div><strong>Email:</strong> {user.email}</div>
              </div>

              <button
                type="button"
                className="btn btn-emerald btn-lg"
                style={{ width: '100%' }}
                disabled={processing}
                onClick={() => {
                  setError('');
                  setProcessing(true);
                  launchPayment(user);
                }}
              >
                <CreditCard size={18} />{' '}
                {processing
                  ? 'Opening Razorpay...'
                  : price === 0
                  ? 'Enroll Free Now'
                  : `Pay ₹${price.toLocaleString('en-IN')} via Razorpay`}
              </button>
            </div>
          ) : (
            <>
              {/* Register vs Login Toggle */}
              <div className="tabs" style={{ marginBottom: 18, width: '100%', justifyContent: 'center' }}>
                <button
                  type="button"
                  className={`tab-btn ${authTab === 'register' ? 'active' : ''}`}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => {
                    setAuthTab('register');
                    setError('');
                  }}
                >
                  <UserPlus size={15} /> New Student (Register &amp; Pay)
                </button>
                <button
                  type="button"
                  className={`tab-btn ${authTab === 'login' ? 'active' : ''}`}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => {
                    setAuthTab('login');
                    setError('');
                  }}
                >
                  <LogIn size={15} /> Already Registered (Login &amp; Pay)
                </button>
              </div>

              <form onSubmit={handleAuthAndPay}>
                {authTab === 'register' && (
                  <>
                    <div className="form-group">
                      <label>Full Name</label>
                      <input
                        className="text-input"
                        required
                        placeholder="Enter your full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label>Mobile Number (Optional)</label>
                      <input
                        className="text-input"
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    className="text-input"
                    type="email"
                    required
                    placeholder="you@example.com"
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

                <button className="btn btn-emerald btn-lg" style={{ width: '100%' }} disabled={processing}>
                  <CreditCard size={18} />{' '}
                  {processing
                    ? 'Processing...'
                    : authTab === 'register'
                    ? `Register & Pay ₹${price.toLocaleString('en-IN')}`
                    : `Login & Pay ₹${price.toLocaleString('en-IN')}`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
