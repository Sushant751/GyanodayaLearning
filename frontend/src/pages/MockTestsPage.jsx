import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileCheck2,
  Clock,
  AlertTriangle,
  Lock,
  Play,
  Trophy,
  CheckCircle2,
  Search,
} from 'lucide-react';
import api from '../services/api';
import { startRazorpayCheckout } from '../services/razorpay';
import { useAuth } from '../context/AuthContext';

export default function MockTestsPage() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [allTests, setAllTests] = useState([]);
  const [selectedExam, setSelectedExam] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/mocktests');
      setAllTests(data);
      if (user) {
        const attRes = await api.get('/mocktests/my-attempts');
        setAttempts(attRes.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleBuyMock = (test) => {
    navigate(`/checkout/MockTest/${test.id}`);
  };

  // Dynamically derive available exams from whatever Admin has seeded
  const dynamicExams = ['All', ...Array.from(new Set(allTests.map((t) => t.examCategory).filter(Boolean)))];

  const visibleTests = allTests.filter((t) => {
    const matchesExam = selectedExam === 'All' || t.examCategory === selectedExam;
    const q = searchText.trim().toLowerCase();
    const matchesSearch = !q || t.title.toLowerCase().includes(q) || t.examCategory.toLowerCase().includes(q);
    return matchesExam && matchesSearch;
  });

  return (
    <div>
      <section className="hero" style={{ padding: '24px 0' }}>
        <div className="container">
          <h1>Mock Tests</h1>
          <p>Timed CBT mock tests for multiple exams (1st mock test is Free, rest chargeable).</p>
        </div>
      </section>

      <section className="container" style={{ padding: '24px 22px 44px' }}>
        <div className="category-bar">
          <div className="tabs">
            {dynamicExams.map((ex) => (
              <button
                key={ex}
                className={`tab-btn ${selectedExam === ex ? 'active' : ''}`}
                onClick={() => setSelectedExam(ex)}
              >
                {ex === 'All' ? 'All Exams' : ex}
              </button>
            ))}
          </div>

          <div className="nav-search" style={{ maxWidth: 260 }}>
            <Search size={15} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search mock tests..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>Loading mock tests...</p>
        ) : visibleTests.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 48 }}>
            <FileCheck2 size={40} color="#7dd3fc" style={{ marginBottom: 12 }} />
            <h3 style={{ color: '#f8fafc', marginBottom: 6 }}>No mock tests match your filter</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Try clearing your search or selecting All Exams.</p>
          </div>
        ) : (
          <div className="course-grid">
            {visibleTests.map((test) => {
              const myAttemptsForTest = attempts.filter((a) => a.mockTestId === test.id);
              const bestAttempt =
                myAttemptsForTest.length > 0
                  ? myAttemptsForTest.reduce((best, cur) => (cur.scoreObtained > best.scoreObtained ? cur : best), myAttemptsForTest[0])
                  : null;
              return (
              <div key={test.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span className="badge badge-purple">{test.examCategory}</span>
                  {test.isFree ? (
                    <span className="badge badge-free">1st Free Mock</span>
                  ) : test.isUnlocked ? (
                    <span className="badge badge-free">
                      <CheckCircle2 size={12} /> Purchased
                    </span>
                  ) : (
                    <span className="badge badge-bestseller">
                      <Lock size={11} /> ₹{Number(test.price).toFixed(0)}
                    </span>
                  )}
                </div>

                <h3 style={{ fontSize: '1.02rem', lineHeight: 1.35, color: '#f8fafc' }}>{test.title}</h3>

                {bestAttempt && (
                  <div
                    style={{
                      fontSize: '0.76rem',
                      color: '#6ee7b7',
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(52, 211, 153, 0.3)',
                      borderRadius: 8,
                      padding: '5px 10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 700,
                    }}
                  >
                    <Trophy size={13} color="#fbbf24" /> Best Score: {bestAttempt.scoreObtained}/{bestAttempt.maxScore} ({bestAttempt.accuracyPercent}%)
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <FileCheck2 size={13} color="#38bdf8" /> {test.questionCount} Qs
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={13} /> {test.durationMinutes}m
                  </span>
                  <span style={{ color: '#34d399' }}>+{test.marksPerQuestion}</span>
                  <span style={{ color: '#f87171', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <AlertTriangle size={12} /> -{test.negativeMarks}
                  </span>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  {test.isUnlocked ? (
                    <button
                      className="btn btn-emerald btn-sm"
                      style={{ width: '100%' }}
                      onClick={() => {
                        if (!user) navigate('/auth');
                        else navigate(`/mock-tests/${test.id}/attempt`);
                      }}
                    >
                      <Play size={14} /> {bestAttempt ? 'Re-Attempt CBT Test' : 'Start CBT Test'}
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={() => handleBuyMock(test)}
                      disabled={buyingId === test.id}
                    >
                      {buyingId === test.id
                        ? 'Unlocking...'
                        : `Buy & Unlock — ₹${Number(test.price).toFixed(0)}`}
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}

        {attempts.length > 0 && (
          <div style={{ marginTop: 40 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.2rem' }}>
              <Trophy size={20} color="#fbbf24" /> Your Past Mock Test Scores
            </h2>
            <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.08)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
                    <th style={{ padding: '11px 14px' }}>Mock Test</th>
                    <th style={{ padding: '11px 14px' }}>Exam</th>
                    <th style={{ padding: '11px 14px' }}>Score</th>
                    <th style={{ padding: '11px 14px' }}>Accuracy</th>
                    <th style={{ padding: '11px 14px' }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <td style={{ padding: '11px 14px', fontWeight: 600 }}>{a.mockTestTitle}</td>
                      <td style={{ padding: '11px 14px' }}>
                        <span className="badge badge-purple">{a.examCategory}</span>
                      </td>
                      <td style={{ padding: '11px 14px', fontWeight: 800 }}>
                        {a.scoreObtained} / {a.maxScore}
                      </td>
                      <td style={{ padding: '11px 14px', fontWeight: 700, color: '#34d399' }}>
                        {a.accuracyPercent}%
                      </td>
                      <td style={{ padding: '11px 14px', color: '#94a3b8' }}>
                        {new Date(a.submittedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
