import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlayCircle, Award, Sparkles } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function MyLearningPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    api
      .get('/learning/my-courses')
      .then((res) => setCourses(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div>
      <section className="hero">
        <div className="container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div>
            <h1>My Prep Dashboard</h1>
            <p>Welcome back, {user?.fullName}. Resume your enrolled batches or claim certificates.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link to="/certificates" className="btn btn-gold btn-sm">
              <Award size={16} /> My Certificates
            </Link>
          </div>
        </div>
      </section>

      <section className="container" style={{ padding: '40px 24px' }}>
        {loading ? (
          <p style={{ textAlign: 'center', color: '#6a6f73' }}>Loading your enrolled courses...</p>
        ) : courses.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 48 }}>
            <Sparkles size={40} color="#a435f0" style={{ marginBottom: 12 }} />
            <h2>You haven&apos;t enrolled in any courses yet</h2>
            <p style={{ color: '#6a6f73', margin: '8px 0 20px' }}>
              Browse our marketplace and enroll in a course to start streaming study videos.
            </p>
            <Link to="/" className="btn btn-primary">
              Explore Courses
            </Link>
          </div>
        ) : (
          <div className="course-grid">
            {courses.map((c) => (
              <div key={c.courseId} className="course-card">
                <div className="course-thumb">
                  <img src={c.thumbnailUrl} alt={c.title} />
                  {c.hasCertificate && (
                    <div className="course-badge-overlay">
                      <span className="badge badge-free">Certified</span>
                    </div>
                  )}
                </div>
                <div className="course-body">
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6d28d9' }}>{c.category}</span>
                  <h3 className="course-title">{c.title}</h3>
                  <div className="course-instructor">{c.instructorName}</div>

                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 5 }}>
                      <span>Progress</span>
                      <strong>{c.progressPercent}%</strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${c.progressPercent}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <Link to={`/learn/${c.courseId}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      <PlayCircle size={15} /> {c.progressPercent >= 100 ? 'Review' : 'Resume'}
                    </Link>
                    {c.contentType === 'CourseWithCertification' ? (
                      c.progressPercent >= 100 ? (
                        <Link to={`/quiz/${c.courseId}`} className="btn btn-gold btn-sm">
                          <Award size={15} /> Get Certified
                        </Link>
                      ) : (
                        <span
                          className="badge"
                          style={{
                            background: 'rgba(255,255,255,0.1)',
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
                        <Award size={15} /> Completion Cert
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
