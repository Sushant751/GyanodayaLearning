import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Printer, ShieldCheck, Copy, Check, ExternalLink } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function computeGrade(scorePercent) {
  const s = Number(scorePercent || 0);
  if (s >= 90) return 'O (Outstanding)';
  if (s >= 80) return 'A+ (Distinction)';
  if (s >= 70) return 'A (First Class)';
  if (s >= 60) return 'B+ (Merit)';
  return 'B (Passed)';
}

export default function CertificatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [certs, setCerts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedType, setCopiedType] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    api
      .get('/learning/certificates/my')
      .then((res) => {
        setCerts(res.data || []);
        if (res.data?.length > 0) setSelected(res.data[0]);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const handleCopy = (text, type) => {
    navigator.clipboard?.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(''), 2200);
  };

  const getLinkedInAddUrl = (cert) => {
    const issued = new Date(cert.issuedAt);
    const verifyUrl = `${window.location.origin}/verify/${cert.certificateCode}`;
    const params = new URLSearchParams({
      startTask: 'CERTIFICATION_NAME',
      name: cert.courseTitle,
      organizationName: 'Gyanodaya Learning',
      issueYear: String(issued.getFullYear()),
      issueMonth: String(issued.getMonth() + 1),
      certUrl: verifyUrl,
      certId: cert.certificateCode,
    });
    return `https://www.linkedin.com/profile/add?${params.toString()}`;
  };

  return (
    <div className="container" style={{ padding: '32px 24px 56px' }}>
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.8rem', color: '#f8fafc' }}>My Earned Certificates</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: 4 }}>
            Official Gyanodaya Learning credentials with marks, grade, and public verification ID.
          </p>
        </div>

        {selected && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => handleCopy(selected.certificateCode, 'id')}
            >
              {copiedType === 'id' ? (
                <>
                  <Check size={15} color="#34d399" /> ID Copied
                </>
              ) : (
                <>
                  <Copy size={15} /> Copy ID
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                handleCopy(`${window.location.origin}/verify/${selected.certificateCode}`, 'link')
              }
            >
              {copiedType === 'link' ? (
                <>
                  <Check size={15} color="#34d399" /> Link Copied
                </>
              ) : (
                <>
                  <ShieldCheck size={15} /> Copy Verify Link
                </>
              )}
            </button>
            <a
              href={getLinkedInAddUrl(selected)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline btn-sm"
            >
              <ExternalLink size={15} /> Add to LinkedIn
            </a>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', color: '#94a3b8', padding: 40 }}>Loading certificates...</p>
      ) : certs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <Award size={48} color="#fbbf24" style={{ marginBottom: 12 }} />
          <h2 style={{ color: '#f8fafc' }}>No certificates earned yet</h2>
          <p style={{ color: '#94a3b8', margin: '8px 0 20px', fontSize: '0.92rem' }}>
            Pass any Certification Course exam or complete a Completion Course to unlock your official
            Gyanodaya Learning certificate!
          </p>
          <Link to="/my-learning" className="btn btn-primary">
            Go to My Dashboard
          </Link>
        </div>
      ) : (
        <div>
          {certs.length > 1 && (
            <div className="no-print tabs" style={{ marginBottom: 22 }}>
              {certs.map((c) => (
                <button
                  key={c.id}
                  className={`tab-btn ${selected?.id === c.id ? 'active' : ''}`}
                  onClick={() => setSelected(c)}
                >
                  {c.courseTitle} • {c.contentType === 'CourseWithCertification' ? 'Certification' : 'Completion'}
                </button>
              ))}
            </div>
          )}

          {selected && (() => {
            const isCertification = selected.contentType === 'CourseWithCertification';
            return (
            <div
              className="certificate-frame"
              style={{
                background: 'linear-gradient(160deg, #ffffff 0%, #f8fafc 55%, #fffbeb 100%)',
                border: isCertification ? '10px double #92400e' : '10px double #1e3a8a',
                outline: isCertification ? '3px solid #d97706' : '3px solid #0284c7',
                outlineOffset: '-18px',
                borderRadius: 16,
                padding: '38px 44px 32px',
                maxWidth: 900,
                position: 'relative',
                color: '#0f172a',
              }}
            >
              {/* Top Row: Credential No & Date of Issue */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  fontSize: '0.82rem',
                  color: '#475569',
                  fontWeight: 700,
                  marginBottom: 14,
                  paddingBottom: 10,
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <span>
                  Certificate No:{' '}
                  <code style={{ color: '#1e3a8a', fontWeight: 800, fontSize: '0.86rem' }}>
                    {selected.certificateCode}
                  </code>
                </span>
                <span>
                  Date of Issue:{' '}
                  <strong style={{ color: '#0f172a' }}>
                    {new Date(selected.issuedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </strong>
                </span>
              </div>

              {/* Academy Logo & Title */}
              <img
                src="/logo.jpg"
                alt="Gyanodaya Learning"
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  margin: '0 auto 10px',
                  display: 'block',
                  border: '3px solid #d97706',
                  boxShadow: '0 6px 16px rgba(30, 58, 138, 0.18)',
                }}
              />

              <div
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 900,
                  letterSpacing: '0.24em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: 4,
                }}
              >
                GYANODAYA LEARNING
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: 12 }}>
                Official Learning, Examination &amp; Certification Portal
              </div>

              {/* Official Certification vs Completion Tag */}
              <div style={{ marginBottom: 12 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 18px',
                    borderRadius: 999,
                    fontSize: '0.78rem',
                    fontWeight: 900,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    background: isCertification
                      ? 'linear-gradient(135deg, #fef08a, #f59e0b)'
                      : 'linear-gradient(135deg, #e0f2fe, #38bdf8)',
                    color: isCertification ? '#78350f' : '#0c4a6e',
                    border: isCertification ? '1.5px solid #d97706' : '1.5px solid #0284c7',
                  }}
                >
                  <Award size={14} /> {isCertification ? 'CERTIFICATION' : 'COMPLETION'}
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(1.75rem, 3.2vw, 2.4rem)',
                  fontFamily: 'Georgia, serif',
                  color: '#0f172a',
                  marginBottom: 10,
                  letterSpacing: '0.02em',
                }}
              >
                {isCertification ? 'Certificate of Certification' : 'Certificate of Completion'}
              </h1>

              <p style={{ color: '#475569', fontSize: '0.98rem', marginBottom: 12 }}>
                This is to proudly certify that
              </p>

              {/* Student Name */}
              <div
                style={{
                  fontSize: 'clamp(1.7rem, 3vw, 2.25rem)',
                  fontFamily: 'Georgia, serif',
                  fontWeight: 800,
                  color: '#1e3a8a',
                  borderBottom: '2px solid #d97706',
                  display: 'inline-block',
                  padding: '0 36px 8px',
                  marginBottom: 16,
                }}
              >
                {selected.studentName}
              </div>

              <p style={{ color: '#475569', fontSize: '0.98rem', marginBottom: 8 }}>
                {isCertification
                  ? 'has successfully completed the program and qualified in the official certification examination for'
                  : 'has successfully completed all course modules and video lectures for'}
              </p>

              {/* Course Title & Category */}
              <h2
                style={{
                  fontSize: '1.45rem',
                  color: '#0f172a',
                  fontWeight: 800,
                  marginBottom: 6,
                }}
              >
                {selected.courseTitle}
              </h2>
              {selected.category && (
                <div
                  style={{
                    display: 'inline-block',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#1e3a8a',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    padding: '3px 12px',
                    borderRadius: 999,
                    marginBottom: 20,
                  }}
                >
                  Program / Exam Stream: {selected.category}
                </div>
              )}

              {/* Official Marks & Performance Table */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 10,
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: 12,
                  padding: '14px 16px',
                  margin: '4px auto 26px',
                  maxWidth: 740,
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                    Student Name
                  </div>
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{selected.studentName}</strong>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                    {isCertification ? 'Exam Marks / Score' : 'Course Progress'}
                  </div>
                  <strong style={{ fontSize: '1rem', color: '#047857' }}>
                    {isCertification
                      ? `${selected.scorePercent} / 100 (${selected.scorePercent}%)`
                      : '100% Completed'}
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                    {isCertification ? 'Grade' : 'Certificate Type'}
                  </div>
                  <strong style={{ fontSize: '0.9rem', color: '#1e3a8a' }}>
                    {isCertification ? computeGrade(selected.scorePercent) : 'Completion'}
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                    Status
                  </div>
                  <strong style={{ fontSize: '0.92rem', color: '#047857' }}>
                    {isCertification ? 'CERTIFIED / PASSED' : 'COMPLETED'}
                  </strong>
                </div>
              </div>

              {/* Signatures & Official Seal */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto 1fr',
                  alignItems: 'end',
                  gap: 20,
                  paddingTop: 14,
                  borderTop: '1px solid #e2e8f0',
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      fontFamily: 'Georgia, serif',
                      fontStyle: 'italic',
                      fontSize: '1.05rem',
                      color: '#1e3a8a',
                      marginBottom: 4,
                    }}
                  >
                    {selected.instructorName}
                  </div>
                  <div style={{ borderTop: '1.5px solid #475569', width: '75%', margin: '0 auto 5px' }} />
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>Course Faculty / Instructor</div>
                </div>

                {/* Verified Gold Seal */}
                <div
                  style={{
                    width: 82,
                    height: 82,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 30% 30%, #fef08a, #d97706)',
                    border: '3px double #92400e',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    boxShadow: '0 6px 16px rgba(217, 119, 6, 0.35)',
                    margin: '0 auto',
                  }}
                >
                  <Award size={26} />
                  <span style={{ fontSize: '0.58rem', fontWeight: 900, letterSpacing: '0.08em' }}>VERIFIED</span>
                </div>

                <div style={{ textAlign: 'center' }}>
                  <div
                    style={{
                      fontFamily: 'Georgia, serif',
                      fontStyle: 'italic',
                      fontSize: '1.05rem',
                      color: '#1e3a8a',
                      marginBottom: 4,
                    }}
                  >
                    Gyanodaya Learning
                  </div>
                  <div style={{ borderTop: '1.5px solid #475569', width: '75%', margin: '0 auto 5px' }} />
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                    Controller of Examinations
                  </div>
                </div>
              </div>

              {/* Public Verification Footer */}
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 12,
                  borderTop: '1px dashed #cbd5e1',
                  fontSize: '0.76rem',
                  color: '#475569',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  Verify authenticity online:{' '}
                  <strong style={{ color: '#1e3a8a' }}>
                    {window.location.origin}/verify/{selected.certificateCode}
                  </strong>
                </span>
                <Link
                  to={`/verify/${selected.certificateCode}`}
                  className="no-print"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: '#1e3a8a',
                    fontWeight: 700,
                  }}
                >
                  <ShieldCheck size={14} /> Open Verify Page
                </Link>
              </div>
            </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
