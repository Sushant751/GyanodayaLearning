import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, Search, XCircle, Award, Copy, Check } from 'lucide-react';
import api from '../services/api';

export default function VerifyCertificatePage() {
  const { code: routeCode } = useParams();
  const [code, setCode] = useState(routeCode || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const verify = async (targetCode) => {
    if (!targetCode?.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.get(`/learning/certificates/verify/${encodeURIComponent(targetCode.trim())}`);
      setResult(data.certificate);
    } catch {
      setError('No valid certificate found matching that credential code.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) verify(routeCode);
  }, [routeCode]);

  const handleCopyVerifyLink = () => {
    if (!result?.certificateCode) return;
    const url = `${window.location.origin}/verify/${result.certificateCode}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="container"
      style={{
        padding: '48px 24px',
        maxWidth: 700,
        minHeight: 'calc(100vh - 190px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div className="card animate-in" style={{ padding: 34, width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <div className="highlight-icon" style={{ width: 54, height: 54, margin: '0 auto 14px', borderRadius: 16 }}>
            <ShieldCheck size={28} color="#34d399" />
          </div>
          <h1 style={{ fontSize: '1.7rem', color: '#f8fafc', marginBottom: 8 }}>
            Verify a Gyanodaya Learning Certificate
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
            Enter a credential code (e.g. <code style={{ color: '#7dd3fc' }}>GLRN-2026-XXXXXXXX</code>) to verify authenticity in real time.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(code);
          }}
          style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}
        >
          <input
            className="text-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Enter certificate code..."
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <button className="btn btn-primary" disabled={loading}>
            <Search size={17} /> {loading ? 'Checking...' : 'Verify'}
          </button>
        </form>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              color: '#fecaca',
              background: 'rgba(239, 68, 68, 0.16)',
              border: '1px solid rgba(248, 113, 113, 0.45)',
              padding: 14,
              borderRadius: 12,
              fontSize: '0.9rem',
            }}
          >
            <XCircle size={20} color="#f87171" style={{ flexShrink: 0 }} /> {error}
          </div>
        )}

        {result && (
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1.5px solid rgba(52, 211, 153, 0.5)',
              borderRadius: 16,
              padding: 24,
              color: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#34d399', fontWeight: 800, fontSize: '1.05rem' }}>
                  <Award size={24} /> Verified Authentic Certificate
                </span>
                <span className={`badge ${result.contentType === 'CourseWithCertification' ? 'badge-bestseller' : 'badge-purple'}`}>
                  {result.contentType === 'CourseWithCertification' ? 'CERTIFICATION' : 'COMPLETION'}
                </span>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleCopyVerifyLink}>
                {copied ? <><Check size={14} color="#34d399" /> Link Copied</> : <><Copy size={14} /> Copy Verify Link</>}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: '0.92rem' }}>
              <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Recipient</div>
                <strong style={{ color: '#f8fafc' }}>{result.studentName}</strong>
              </div>
              <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Course</div>
                <strong style={{ color: '#f8fafc' }}>{result.courseTitle}</strong>
              </div>
              <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Exam / Completion Score</div>
                <strong style={{ color: '#34d399' }}>{result.scorePercent}%</strong>
              </div>
              <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Issued On</div>
                <strong style={{ color: '#f8fafc' }}>{new Date(result.issuedAt).toLocaleDateString()}</strong>
              </div>
              <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px 14px', borderRadius: 10, gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Credential ID</div>
                <code style={{ color: '#7dd3fc', fontWeight: 700, fontSize: '0.95rem' }}>{result.certificateCode}</code>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
