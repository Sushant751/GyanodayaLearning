import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Star,
  Check,
  PlayCircle,
  Award,
  Globe,
  Clock,
  ChevronDown,
  ChevronUp,
  Lock,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import { startRazorpayCheckout } from '../services/razorpay';
import { useAuth } from '../context/AuthContext';

export default function CourseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [openSections, setOpenSections] = useState({});
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  const fetchDetail = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/courses/${id}`);
      setDetail(data);
      const initialOpen = {};
      (data.sections || []).forEach((s, idx) => {
        initialOpen[s.id] = idx === 0;
      });
      setOpenSections(initialOpen);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handleEnroll = async () => {
    const isFree = Number(detail.course.price) === 0;
    if (!isFree) {
      navigate(`/checkout/Course/${id}`);
      return;
    }
    if (!user) {
      navigate('/auth');
      return;
    }
    setEnrolling(true);
    try {
      await api.post(`/learning/enroll/${id}`);
      await refreshProfile();
      navigate(`/learn/${id}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not enroll.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const { data } = await api.post(`/courses/${id}/reviews`, {
        rating: Number(reviewRating),
        comment: reviewComment,
      });
      setDetail((prev) => ({ ...prev, reviews: data }));
      setReviewComment('');
      setReviewMsg('Thanks! Your review has been published.');
    } catch (err) {
      setReviewMsg(err.response?.data?.message || 'Could not post review.');
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '64px 24px', textAlign: 'center' }}>
        Loading course syllabus...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="container" style={{ padding: '64px 24px', textAlign: 'center' }}>
        <h2>Course not found</h2>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>
          Back to Catalog
        </Link>
      </div>
    );
  }

  const { course, sections, reviews, isEnrolled, progressPercent, hasQuiz } = detail;
  const learnPoints = (course.whatYouWillLearn || '').split('|').filter(Boolean);
  const isFree = Number(course.price) === 0;

  return (
    <div>
      {/* Udemy-style Dark Header */}
      <section className="detail-hero">
        <div className="container detail-layout">
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
              <span className="badge badge-purple">{course.category}</span>
              {course.isBestseller && <span className="badge badge-bestseller">Bestseller</span>}
              <span style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>{course.level}</span>
            </div>

            <h1 style={{ fontSize: '2.15rem', lineHeight: 1.2, marginBottom: 14 }}>
              {course.title}
            </h1>
            <p style={{ fontSize: '1.05rem', color: '#e2e8f0', marginBottom: 18 }}>
              {course.subtitle}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', fontSize: '0.9rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fbbf24', fontWeight: 700 }}>
                {Number(course.averageRating).toFixed(1)}
                <Star size={16} fill="#fbbf24" />
                <span style={{ color: '#cbd5e1', fontWeight: 400 }}>
                  ({reviews.length} reviews • {course.studentCount.toLocaleString()} students)
                </span>
              </span>
              <span style={{ color: '#cbd5e1' }}>
                Created by <strong style={{ color: '#c4b5fd' }}>{course.instructorName}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#cbd5e1' }}>
                <Globe size={15} /> {course.language}
              </span>
            </div>
          </div>

          {/* Floating Enrollment Card */}
          <div className="sticky-card">
            <img
              src={course.thumbnailUrl}
              alt={course.title}
              style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }}
            />
            <div style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 16 }}>
                <span style={{ fontSize: '1.9rem', fontWeight: 800 }}>
                  {isFree ? 'Free' : `₹${Number(course.price).toLocaleString('en-IN')}`}
                </span>
                {!isFree && Number(course.originalPrice) > Number(course.price) && (
                  <span style={{ textDecoration: 'line-through', color: '#6a6f73' }}>
                    ₹{Number(course.originalPrice).toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              {isEnrolled ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#059669' }}>
                    {detail.hasSubscriptionAccess ? 'Unlocked via Exam Pro Pass' : 'Enrolled'} • {progressPercent}% complete
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <Link to={`/learn/${course.id}`} className="btn btn-primary btn-lg" style={{ width: '100%' }}>
                    <PlayCircle size={18} /> {progressPercent >= 100 ? 'Review Lessons' : 'Continue Learning'}
                  </Link>
                  {course.contentType === 'CourseWithCertification' && hasQuiz && (
                    progressPercent >= 100 ? (
                      <Link to={`/quiz/${course.id}`} className="btn btn-gold" style={{ width: '100%' }}>
                        <Award size={18} /> Take Certification Exam
                      </Link>
                    ) : (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: '#cbd5e1',
                          background: 'rgba(255,255,255,0.08)',
                          border: '1px solid rgba(255,255,255,0.16)',
                          borderRadius: 10,
                          padding: '9px 12px',
                          textAlign: 'center',
                        }}
                      >
                        <Lock size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                        Complete 100% of lessons ({progressPercent}%) to unlock Certification Exam
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  <button
                    className="btn btn-primary btn-lg"
                    style={{ width: '100%' }}
                    onClick={handleEnroll}
                    disabled={enrolling}
                  >
                    <Sparkles size={18} />{' '}
                    {enrolling
                      ? 'Processing...'
                      : isFree
                      ? 'Enroll Free & Start'
                      : `Buy Course — ₹${Number(course.price).toLocaleString('en-IN')}`}
                  </button>
                </div>
              )}

              <div style={{ marginTop: 18, fontSize: '0.86rem', color: '#e2e8f0', display: 'grid', gap: 8 }}>
                <div style={{ fontWeight: 700 }}>This course includes:</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PlayCircle size={16} color="#6d28d9" /> {course.lessonCount} on-demand HD video lessons
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Clock size={16} color="#38bdf8" /> Full lifetime streaming access
                </div>
                {course.contentType === 'CourseWithCertification' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Award size={16} color="#fbbf24" /> Certification Exam &amp; Verifiable Certificate (after 100% completion)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <section className="container" style={{ padding: '40px 24px', maxWidth: 920, marginLeft: 'auto', marginRight: 'auto' }}>
        {learnPoints.length > 0 && (
          <div className="learn-box">
            <h2 style={{ fontSize: '1.35rem' }}>What you&apos;ll learn</h2>
            <div className="learn-grid">
              {learnPoints.map((pt, idx) => (
                <div key={idx} className="learn-item">
                  <Check size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Course Description */}
        <div style={{ marginBottom: 36 }}>
          <h2 style={{ fontSize: '1.35rem', marginBottom: 10 }}>Course Description</h2>
          <p style={{ color: '#cbd5e1', whiteSpace: 'pre-line' }}>{course.description}</p>
        </div>

        {/* Curriculum Accordion */}
        <div style={{ marginBottom: 40 }}>
          <h2 style={{ fontSize: '1.35rem', marginBottom: 14 }}>
            Course Content {!isEnrolled && !isFree && '(Module 1 Preview)'}
          </h2>
          {sections.map((sec) => {
            const isOpen = !!openSections[sec.id];
            return (
              <div key={sec.id} className="accordion-section">
                <button
                  type="button"
                  className="accordion-header"
                  onClick={() => setOpenSections((prev) => ({ ...prev, [sec.id]: !prev[sec.id] }))}
                >
                  <span>{sec.title}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: '#94a3b8' }}>
                    {sec.lessons.length} lectures
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </span>
                </button>
                {isOpen && (
                  <div>
                    {sec.lessons.map((lesson) => (
                      <div key={lesson.id} className="lesson-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <PlayCircle size={17} color="#38bdf8" />
                          <span>{lesson.title}</span>
                          {!isEnrolled && !isFree && (
                            <Link
                              to={`/learn/${course.id}`}
                              style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: 700, textDecoration: 'underline' }}
                            >
                              Preview
                            </Link>
                          )}
                        </div>
                        <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>
                          {Math.max(1, Math.round(lesson.durationSeconds / 60))} min
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {!isEnrolled && !isFree && (
            <div
              className="card"
              style={{
                marginTop: 14,
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                borderColor: 'rgba(251, 191, 36, 0.45)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9rem', color: '#fde68a' }}>
                <Lock size={18} />
                <span>Only Module 1 is visible in preview. Purchase the course to unlock all remaining modules.</span>
              </div>
              <Link to={`/checkout/Course/${course.id}`} className="btn btn-emerald btn-sm">
                Unlock Full Course — ₹{Number(course.price).toLocaleString('en-IN')}
              </Link>
            </div>
          )}
        </div>

        {/* Reviews */}
        <div>
          <h2 style={{ fontSize: '1.35rem', marginBottom: 16 }}>Student Reviews ({reviews.length})</h2>
          <div style={{ display: 'grid', gap: 14, marginBottom: 24 }}>
            {reviews.map((r) => (
              <div key={r.id} className="card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong>{r.userName}</strong>
                  <span style={{ color: '#f59e0b', display: 'inline-flex', gap: 2 }}>
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} size={14} fill="#f59e0b" />
                    ))}
                  </span>
                </div>
                <p style={{ fontSize: '0.92rem', color: '#cbd5e1' }}>{r.comment}</p>
              </div>
            ))}
          </div>

          {user && (
            <form className="card" onSubmit={handleReviewSubmit}>
              <h3 style={{ marginBottom: 12 }}>Leave a Review</h3>
              <div className="form-group">
                <label>Rating</label>
                <select
                  className="select-input"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(e.target.value)}
                >
                  <option value={5}>5 Stars — Outstanding</option>
                  <option value={4}>4 Stars — Great</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Needs Work</option>
                </select>
              </div>
              <div className="form-group">
                <label>Comment</label>
                <textarea
                  className="textarea-input"
                  rows={3}
                  placeholder="Share what you loved about this course..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  required
                />
              </div>
              <button className="btn btn-dark">Submit Review</button>
              {reviewMsg && <p style={{ marginTop: 10, color: '#059669', fontSize: '0.88rem' }}>{reviewMsg}</p>}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
