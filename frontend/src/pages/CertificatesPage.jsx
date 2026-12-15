import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Printer, ShieldCheck, Sparkles } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CertificatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [certs, setCerts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    api
      .get('/learning/certificates/my')
      .then((res) => {
        setCerts(res.data);
        if (res.data.length > 0) setSelected(res.data[0]);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="container" style={{ padding: '40px 24px' }}>
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.9rem' }}>My Earned Certificates</h1>
          <p style={{ color: '#6a6f73' }}>
            Every certificate is stored in SQL Server and publicly verifiable via its unique credential code.
          </p>
        </div>
        {selected && (
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={17} /> Print / Save as PDF
          </button>
        )}
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', color: '#6a6f73' }}>Loading certificates...</p>
      ) : certs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <Award size={48} color="#a435f0" style={{ marginBottom: 12 }} />
          <h2>No certificates earned yet</h2>
          <p style={{ color: '#6a6f73', margin: '8px 0 20px' }}>
            Pass any course&apos;s certification exam (70%+) or complete a Completion Course to unlock your official Gyanodaya Learning certificate!
          </p>
          <Link to="/my-learning" className="btn btn-primary">
            Go to My Learning
          </Link>
        </div>
      ) : (
        <div>
          {certs.length > 1 && (
            <div className="no-print tabs" style={{ marginBottom: 24 }}>
              {certs.map((c) => (
                <button
                  key={c.id}
                  className={`tab-btn ${selected?.id === c.id ? 'active' : ''}`}
                  onClick={() => setSelected(c)}
                >
                  {c.courseTitle}
                </button>
              ))}
            </div>
          )}

          {selected && (
            <div className="certificate-frame">
              <img
                src="/logo.jpg"
                alt="Gyanodaya Learning"
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  margin: '0 auto 14px',
                  display: 'block',
                  border: '3px solid #0284c7',
                }}
              />

              <div
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  letterSpacing: '0.2em',
                  textTransform: 'uppercase',
                  color: '#0284c7',
                  marginBottom: 8,
                }}
              >
                Gyanodaya Learning
              </div>

              <h1 style={{ fontSize: '2.4rem', marginBottom: 12, color: '#1c1d1f' }}>
                Certificate of Completion
              </h1>

              <p style={{ color: '#6a6f73', fontSize: '1rem', marginBottom: 16 }}>
                This proudly certifies that
              </p>

              <div
                className="brand-font"
                style={{
                  fontSize: '2.1rem',
                  fontWeight: 800,
                  color: '#4c1d95',
                  borderBottom: '2px solid #e5e7eb',
                  display: 'inline-block',
                  padding: '0 28px 8px',
                  marginBottom: 18,
                }}
              >
                {selected.studentName}
              </div>

              <p style={{ color: '#6a6f73', fontSize: '1rem', marginBottom: 10 }}>
                has successfully mastered and passed the certification exam for
              </p>

              <h2 style={{ fontSize: '1.5rem', color: '#1c1d1f', marginBottom: 24 }}>
                {selected.courseTitle}
              </h2>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  flexWrap: 'wrap',
                  gap: 20,
                  borderTop: '1px solid #e5e7eb',
                  paddingTop: 22,
                  marginTop: 12,
                  fontSize: '0.88rem',
                }}
              >
                <div>
                  <div style={{ color: '#6a6f73' }}>Instructor</div>
                  <strong>{selected.instructorName}</strong>
                </div>
                <div>
                  <div style={{ color: '#6a6f73' }}>Exam Score</div>
                  <strong style={{ color: '#059669' }}>{selected.scorePercent}% (Passed)</strong>
                </div>
                <div>
                  <div style={{ color: '#6a6f73' }}>Issued On</div>
                  <strong>{new Date(selected.issuedAt).toLocaleDateString()}</strong>
                </div>
                <div>
                  <div style={{ color: '#6a6f73' }}>Credential ID</div>
                  <code>{selected.certificateCode}</code>
                </div>
              </div>

              <div className="no-print" style={{ marginTop: 26 }}>
                <Link
                  to={`/verify/${selected.certificateCode}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    color: '#6d28d9',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                  }}
                >
                  <ShieldCheck size={16} /> Open Public Verification Link
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
