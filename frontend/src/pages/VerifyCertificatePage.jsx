import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, Search, XCircle, Award } from 'lucide-react';
import api from '../services/api';

export default function VerifyCertificatePage() {
  const { code: routeCode } = useParams();
  const [code, setCode] = useState(routeCode || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="container" style={{ padding: '48px 24px', maxWidth: 680 }}>
      <div className="card" style={{ padding: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <ShieldCheck size={44} color="#10b981" style={{ marginBottom: 10 }} />
          <h1>Verify a Gyanodaya Learning Certificate</h1>
          <p style={{ color: '#6a6f73', marginTop: 6 }}>
            Enter a credential code (e.g. <code>SKSP-2026-XXXXXXXX</code>) to verify authenticity directly against SQL Server.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(code);
          }}
          style={{ display: 'flex', gap: 10, marginBottom: 24 }}
        >
          <input
            className="text-input"
            style={{ flex: 1 }}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b91c1c', background: '#fef2f2', padding: 14, borderRadius: 10 }}>
            <XCircle size={20} /> {error}
          </div>
        )}

        {result && (
          <div style={{ background: '#ecfdf5', border: '1.5px solid #6ee7b7', borderRadius: 12, padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#065f46', fontWeight: 800, marginBottom: 12 }}>
              <Award size={24} /> Verified Authentic Certificate
            </div>
            <div style={{ display: 'grid', gap: 8, fontSize: '0.95rem' }}>
              <div><strong>Recipient:</strong> {result.studentName}</div>
              <div><strong>Course:</strong> {result.courseTitle}</div>
              <div><strong>Instructor:</strong> {result.instructorName}</div>
              <div><strong>Exam Score:</strong> {result.scorePercent}%</div>
              <div><strong>Issued Date:</strong> {new Date(result.issuedAt).toLocaleDateString()}</div>
              <div><strong>Code:</strong> <code>{result.certificateCode}</code></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
