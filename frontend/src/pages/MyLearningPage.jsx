import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlayCircle,
  Award,
  Sparkles,
  BookOpen,
  FileCheck2,
  TrendingUp,
  CheckCircle2,
  Compass,
  Clock,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function MyLearningPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    Promise.all([
      api.get('/learning/my-courses').catch(() => ({ data: [] })),
      api.get('/mocktests/my-attempts').catch(() => ({ data: [] })),
      api.get('/learning/certificates/my').catch(() => ({ data: [] })),
    ])
      .then(([courseRes, attemptRes, certRes]) => {
        setCourses(courseRes.data || []);
        setAttempts(attemptRes.data || []);
        setCertificates(certRes.data || []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const avgProgress =
    courses.length > 0
      ? Math.round(courses.reduce((sum, c) => sum + (Number(c.progressPercent) || 0), 0) / courses.length)
      : 0;

  return (
    <div className="container" style={{ padding: '26px 24px 52px' }}>
      {/* ==================== DASHBOARD HEADER ==================== */}
      <div
        className="card animate-in"
        style={{
          padding: '24px 26px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div>
          <span className="badge badge-purple" style={{ marginBottom: 8 }}>
            Student Dashboard
          </span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 1.9rem)', color: '#f8fafc', marginBottom: 4 }}>
            Welcome back, {user?.fullName}
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
            Track your enrolled courses, resume paused lectures, check mock test scores, and claim certificates.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/explore" className="btn btn-primary btn-sm">
            <Compass size={15} /> Browse Courses
          </Link>
          <Link to="/mock-tests" className="btn btn-outline btn-sm">
            <FileCheck2 size={15} /> Mock Tests
          </Link>
          <Link to="/certificates" className="btn btn-gold btn-sm">
            <Award size={15} /> Certificates ({certificates.length})
          </Link>
        </div>
      </div>

      {/* ==================== 4 LIVE KPI STATS ==================== */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 14,
          marginBottom: 26,
        }}
      >
        <div className="card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="highlight-icon">
            <BookOpen size={19} color="#7dd3fc" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Enrolled Courses</div>
            <strong style={{ fontSize: '1.35rem', color: '#f8fafc' }}>{courses.length}</strong>
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="highlight-icon">
            <TrendingUp size={19} color="#34d399" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Average Progress</div>
            <strong style={{ fontSize: '1.35rem', color: '#34d399' }}>{avgProgress}%</strong>
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="highlight-icon">
            <FileCheck2 size={19} color="#c4b5fd" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Mock Tests Taken</div>
            <strong style={{ fontSize: '1.35rem', color: '#f8fafc' }}>{attempts.length}</strong>
          </div>
        </div>

        <div className="card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="highlight-icon">
            <Award size={19} color="#fbbf24" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Certificates Earned</div>
            <strong style={{ fontSize: '1.35rem', color: '#fbbf24' }}>{certificates.length}</strong>
          </div>
        </div>
      </div>

      {/* ==================== MY ENROLLED COURSES ==================== */}
      <div style={{ marginBottom: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8, color: '#f8fafc' }}>
            <BookOpen size={19} color="#7dd3fc" /> My Enrolled Courses ({courses.length})
          </h2>
          <Link to="/explore" style={{ fontSize: '0.84rem', fontWeight: 700, color: '#7dd3fc' }}>
            Explore All Courses →
          </Link>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: 44, color: '#94a3b8' }}>
            Loading your dashboard...
          </div>
        ) : courses.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 48 }}>
            <Sparkles size={40} color="#7dd3fc" style={{ marginBottom: 12 }} />
            <h3 style={{ marginBottom: 6, color: '#f8fafc' }}>You haven&apos;t enrolled in any courses yet</h3>
            <p style={{ color: '#94a3b8', margin: '6px 0 20px', fontSize: '0.9rem' }}>
              Explore Free Courses, Completion Courses, Certification Courses, and Mock Tests to begin learning.
            </p>
            <Link to="/explore" className="btn btn-primary">
              <Compass size={16} /> Browse Courses &amp; Mock Tests
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: 18,
            }}
          >
            {courses.map((c) => (
              <div
                key={c.courseId}
                className="card"
                style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <div style={{ position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden', background: '#0b1120' }}>
                  <img
                    src={c.thumbnailUrl}
                    alt={c.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  {c.hasCertificate && (
                    <span
                      className="badge badge-free"
                      style={{ position: 'absolute', top: 10, right: 10 }}
                    >
                      <CheckCircle2 size={12} /> Certified
                    </span>
                  )}
                </div>

                <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="badge badge-purple">{c.category}</span>
                    {c.contentType === 'CourseWithCertification' && (
                      <span className="badge badge-bestseller">
                        <Award size={11} /> Certification
                      </span>
                    )}
                  </div>

                  <h3 style={{ fontSize: '1.02rem', color: '#f8fafc', lineHeight: 1.35 }}>{c.title}</h3>

                  <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 6, color: '#cbd5e1' }}>
                      <span>Course Progress</span>
                      <strong style={{ color: c.progressPercent >= 100 ? '#34d399' : '#7dd3fc' }}>
                        {c.progressPercent}%
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${c.progressPercent}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <Link to={`/learn/${c.courseId}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      <PlayCircle size={15} /> {c.progressPercent >= 100 ? 'Review' : 'Resume'}
                    </Link>
                    {c.contentType === 'CourseWithCertification' ? (
                      c.progressPercent >= 100 ? (
                        <Link to={`/quiz/${c.courseId}`} className="btn btn-gold btn-sm">
                          <Award size={15} /> Exam
                        </Link>
                      ) : (
                        <span
                          className="badge"
                          style={{
                            background: 'rgba(255,255,255,0.08)',
                            color: '#cbd5e1',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                          title="Complete 100% of lessons to unlock the Certification Exam"
                        >
                          Exam at 100%
                        </span>
                      )
                    ) : c.progressPercent >= 100 ? (
                      <button
                        type="button"
                        className="btn btn-gold btn-sm"
                        onClick={async () => {
                          await api.post(`/learning/courses/${c.courseId}/claim-completion-certificate`);
                          navigate('/certificates');
                        }}
                      >
                        <Award size={15} /> Claim Cert
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==================== RECENT MOCK TEST ATTEMPTS ==================== */}
      {attempts.length > 0 && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8, color: '#f8fafc' }}>
              <FileCheck2 size={18} color="#34d399" /> Recent Mock Test Results ({attempts.length})
            </h2>
            <Link to="/mock-tests" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#7dd3fc' }}>
              All Mock Tests →
            </Link>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.06)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                  <th style={{ padding: '10px 12px' }}>Mock Test</th>
                  <th style={{ padding: '10px 12px' }}>Exam</th>
                  <th style={{ padding: '10px 12px' }}>Score</th>
                  <th style={{ padding: '10px 12px' }}>Accuracy</th>
                  <th style={{ padding: '10px 12px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {attempts.slice(0, 6).map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#f8fafc' }}>{a.mockTestTitle}</td>
                    <td style={{ padding: '10px 12px' }}><span className="badge badge-purple">{a.examCategory}</span></td>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#34d399' }}>
                      {a.scoreObtained} / {a.maxScore}
                    </td>
                    <td style={{ padding: '10px 12px', fontWeight: 700 }}>{a.accuracyPercent}%</td>
                    <td style={{ padding: '10px 12px', color: '#94a3b8', fontSize: '0.78rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {new Date(a.submittedAt).toLocaleDateString()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
