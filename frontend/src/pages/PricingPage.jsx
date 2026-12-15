import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { Crown, Check, Sparkles, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function PricingPage() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [plans, setPlans] = useState([]);
  const [activeSub, setActiveSub] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [busyPlanId, setBusyPlanId] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = async () => {
    const plansRes = await api.get('/subscriptions/plans');
    setPlans(plansRes.data);
    if (user) {
      const myRes = await api.get('/subscriptions/my');
      setActiveSub(myRes.data.activeSubscription);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleSubscribe = async (plan) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setBusyPlanId(plan.id);
    try {
      const { data } = await api.post('/subscriptions/subscribe', {
        planId: plan.id,
        paymentMethod,
      });
      setActiveSub(data.subscription);
      setSuccessMsg(data.message);
      await refreshProfile();
      confetti({ particleCount: 120, spread: 75, origin: { y: 0.6 } });
    } catch (err) {
      alert(err.response?.data?.message || 'Subscription activation failed.');
    } finally {
      setBusyPlanId(null);
    }
  };

  return (
    <div>
      <section className="hero" style={{ padding: '22px 0' }}>
        <div className="container">
          <h1>Choose Your Plan</h1>
          <p>3 simple plans managed by Admin: Only Course, Course + Certification, or Only Mock Test.</p>
        </div>
      </section>

      <section className="container" style={{ padding: '44px 24px' }}>
        {activeSub && (
          <div
            style={{
              background: '#ecfdf5',
              border: '1.5px solid #34d399',
              borderRadius: 12,
              padding: '16px 22px',
              marginBottom: 28,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#065f46', fontWeight: 700 }}>
              <ShieldCheck size={22} /> Active Pass: {activeSub.planName} (Valid until{' '}
              {new Date(activeSub.endDate).toLocaleDateString()})
            </div>
            <span className="badge badge-free">Active</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              background: '#f5f0ff',
              border: '1.5px solid #a435f0',
              color: '#4c1d95',
              padding: '14px 20px',
              borderRadius: 10,
              marginBottom: 24,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Sparkles size={18} /> {successMsg}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 28, alignItems: 'center' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>Payment Method:</span>
          {['UPI', 'Debit/Credit Card', 'NetBanking'].map((m) => (
            <button
              key={m}
              type="button"
              className={`tab-btn ${paymentMethod === m ? 'active' : ''}`}
              onClick={() => setPaymentMethod(m)}
            >
              {m}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 24 }}>
          {plans.map((plan) => {
            const features = (plan.features || '').split('|').filter(Boolean);
            const isCurrent = activeSub?.planId === plan.id;
            return (
              <div
                key={plan.id}
                className="card"
                style={{
                  border: plan.isPopular ? '2.5px solid #a435f0' : '1px solid #d1d7dc',
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  padding: 28,
                }}
              >
                {plan.isPopular && (
                  <span
                    className="badge badge-bestseller"
                    style={{ position: 'absolute', top: -12, right: 20, padding: '5px 12px' }}
                  >
                    Most Popular
                  </span>
                )}

                <h2 style={{ fontSize: '1.35rem', marginBottom: 6 }}>{plan.Name || plan.name}</h2>
                <p style={{ fontSize: '0.88rem', color: '#6a6f73', marginBottom: 18 }}>{plan.tagline}</p>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
                  <span style={{ fontSize: '2.2rem', fontWeight: 800 }}>
                    ₹{Number(plan.price).toLocaleString('en-IN')}
                  </span>
                  <span style={{ textDecoration: 'line-through', color: '#6a6f73' }}>
                    ₹{Number(plan.originalPrice).toLocaleString('en-IN')}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#6d28d9', fontWeight: 700, marginBottom: 20 }}>
                  Valid for {plan.durationDays} Days
                </div>

                <div style={{ display: 'grid', gap: 10, marginBottom: 24, flex: 1 }}>
                  {features.map((f, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, fontSize: '0.88rem', alignItems: 'flex-start' }}>
                      <Check size={17} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                <button
                  className={`btn btn-lg ${plan.isPopular ? 'btn-primary' : 'btn-dark'}`}
                  style={{ width: '100%' }}
                  disabled={busyPlanId === plan.id || isCurrent}
                  onClick={() => handleSubscribe(plan)}
                >
                  {isCurrent
                    ? 'Current Active Pass'
                    : busyPlanId === plan.id
                    ? 'Activating...'
                    : `Activate via ${paymentMethod}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
