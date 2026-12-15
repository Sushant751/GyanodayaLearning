import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  FileCheck2,
  Play,
  Clock,
  Star,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Sparkles,
  Search,
  Award,
  ShieldCheck,
  Video,
  ArrowRight,
  Zap,
  GraduationCap,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [mockTests, setMockTests] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'free' | 'comp' | 'cert' | 'mocks'

  const search = searchParams.get('search') || '';
  const [localSearch, setLocalSearch] = useState(search);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  const loadCatalog = () => {
    setLoading(true);
    const reqs = [
      api.get('/courses', { params: { search: search || undefined } }),
      api.get('/mocktests'),
    ];
    if (user) {
      reqs.push(api.get('/learning/my-courses').catch(() => ({ data: [] })));
    }
    Promise.all(reqs)
      .then(([courseRes, mockRes, myRes]) => {
        setCourses(courseRes.data || []);
        setEnrolledCourseIds(new Set((myRes?.data || []).map((e) => e.courseId)));
        const q = search.trim().toLowerCase();
        const filteredMocks = q
          ? (mockRes.data || []).filter(
              (m) =>
                m.title.toLowerCase().includes(q) ||
                m.examCategory.toLowerCase().includes(q)
            )
          : mockRes.data || [];
        setMockTests(filteredMocks);
      })
      .catch((err) => console.error('Failed to load catalog:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCatalog();
  }, [search, user]);

  const handleBuyMock = (test) => {
    setBuyingId(test.id);
    navigate(`/checkout/MockTest/${test.id}`);
  };

  const freeCourses = courses.filter((c) => Number(c.price) === 0);
  const completionCourses = courses.filter(
    (c) => c.contentType !== 'CourseWithCertification' && Number(c.price) > 0
  );
  const certificationCourses = courses.filter(
    (c) => c.contentType === 'CourseWithCertification' && Number(c.price) > 0
  );
  const firstFreeMock = mockTests.find((t) => t.isFree);

  const showFree = (activeFilter === 'all' || activeFilter === 'free') && freeCourses.length > 0;
  const showComp = (activeFilter === 'all' || activeFilter === 'comp') && completionCourses.length > 0;
  const showCert = (activeFilter === 'all' || activeFilter === 'cert') && certificationCourses.length > 0;
  const showMocks = (activeFilter === 'all' || activeFilter === 'mocks') && mockTests.length > 0;

  const hasLeftCourses = showFree || showComp || showCert;
  const totalCatalogItems = courses.length + mockTests.length;

  const renderCourseCard = (course, idx) => {
    const isFree = Number(course.price) === 0;
    const isCert = course.contentType === 'CourseWithCertification';
    const isEnrolled = enrolledCourseIds.has(course.id);

    return (
      <Link
        key={course.id}
        to={`/courses/${course.id}`}
        className="card course-card-metal animate-in"
        style={{ animationDelay: `${0.08 + idx * 0.04}s` }}
      >
        <div className="course-thumb-wrap">
          <img src={course.thumbnailUrl} alt={course.title} />
          <span
            className="thumb-price-pill"
            style={{
              background: isFree ? 'rgba(16, 185, 129, 0.85)' : 'rgba(15, 23, 42, 0.82)',
              color: '#fff',
            }}
          >
            {isFree ? 'FREE' : `₹${Number(course.price).toLocaleString('en-IN')}`}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {isFree ? (
              <span className="badge badge-free">
                <Sparkles size={11} /> Free Course
              </span>
            ) : isCert ? (
              <span className="badge badge-bestseller">
                <Award size={11} /> Certification
              </span>
            ) : (
              <span className="badge badge-purple">Completion Course</span>
            )}
            {course.category && (
              <span className="badge" style={{ background: 'rgba(255,255,255,0.09)', color: '#e2e8f0' }}>
                {course.category}
              </span>
            )}
            {isEnrolled && (
              <span className="badge badge-free">
                <CheckCircle2 size={11} /> Enrolled
              </span>
            )}
          </div>

          <h3 style={{ fontSize: '0.98rem', lineHeight: 1.32, color: '#f8fafc' }}>{course.title}</h3>

          <div style={{ display: 'flex', gap: 14, fontSize: '0.78rem', color: '#94a3b8', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#fbbf24', fontWeight: 700 }}>
              <Star size={12} fill="#fbbf24" color="#fbbf24" />{' '}
              {Number(course.averageRating || 4.8).toFixed(1)}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Video size={12} color="#7dd3fc" /> {course.lessonCount} Lessons
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 4,
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <strong style={{ fontSize: '1.05rem', color: isFree || isEnrolled ? '#34d399' : '#f8fafc' }}>
              {isEnrolled ? 'Unlocked' : isFree ? 'Free (₹0)' : `₹${Number(course.price).toLocaleString('en-IN')}`}
            </strong>
            <div style={{ display: 'flex', gap: 6 }}>
              {isEnrolled ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/learn/${course.id}`);
                  }}
                >
                  <Play size={13} /> Continue
                </button>
              ) : isFree ? (
                <span className="btn btn-emerald btn-sm">
                  <Play size={13} /> Start Free
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/checkout/Course/${course.id}`);
                  }}
                >
                  Buy Now
                </button>
              )}
              <span className="btn btn-outline btn-sm">Preview →</span>
            </div>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <div>
      {/* ==================== ENHANCED LIQUID METAL HERO ==================== */}
      <section className="hero-enhanced">
        <div className="container animate-in">
          <div className="hero-grid">
            <div>
              <div className="hero-badge" style={{ marginBottom: 14 }}>
                <Sparkles size={14} /> Gyanodaya Learning • Exam &amp; Certification Portal
              </div>
              <h1 className="hero-title-metal">
                Master Competitive Exams, Earn Verified Certificates &amp; Ace CBT Mocks
              </h1>
              <p style={{ fontSize: '0.98rem', color: '#cbd5e1', maxWidth: 590, marginBottom: 22, lineHeight: 1.6 }}>
                Structured video courses with resume-from-pause playback, free starter courses,
                proctored-style full-screen CBT mock tests, and verifiable digital certificates —
                all in one unified portal.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a href="#portal-split" className="btn btn-primary">
                  <BookOpen size={16} /> Explore Catalog <ArrowRight size={15} />
                </a>
                {freeCourses.length > 0 && (
                  <a
                    href="#portal-split"
                    onClick={() => setActiveFilter('free')}
                    className="btn btn-emerald"
                  >
                    <Sparkles size={16} /> Free Courses ({freeCourses.length})
                  </a>
                )}
                <Link
                  to={firstFreeMock ? `/mock-tests/${firstFreeMock.id}/attempt` : '/mock-tests'}
                  className="btn btn-outline"
                >
                  <Play size={15} /> Try 1st Free Mock
                </Link>
              </div>
            </div>

            {/* Right Command & Live Catalog Search Card */}
            <div className="hero-command-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={14} color="#7dd3fc" /> Quick Catalog Finder
                </span>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  {totalCatalogItems} Live Items
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchParams(localSearch.trim() ? { search: localSearch.trim() } : {});
                }}
                style={{ display: 'flex', gap: 8, marginBottom: 14 }}
              >
                <input
                  className="text-input"
                  style={{ flex: 1, padding: '10px 13px', fontSize: '0.86rem' }}
                  placeholder="Search SSC-CGL, SBI PO, Python, Mock..."
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                />
                <button className="btn btn-primary btn-sm" type="submit" aria-label="Search">
                  <Search size={16} />
                </button>
              </form>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 9 }}>
                <button
                  type="button"
                  className="hero-stat-tile"
                  onClick={() => { setActiveFilter('free'); document.getElementById('portal-split')?.scrollIntoView({ behavior: 'smooth' }); }}
                  style={{ cursor: 'pointer', color: 'inherit' }}
                >
                  <strong style={{ display: 'block', fontSize: '1.22rem', color: '#34d399' }}>
                    {freeCourses.length}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>Free Courses</span>
                </button>
                <button
                  type="button"
                  className="hero-stat-tile"
                  onClick={() => { setActiveFilter('cert'); document.getElementById('portal-split')?.scrollIntoView({ behavior: 'smooth' }); }}
                  style={{ cursor: 'pointer', color: 'inherit' }}
                >
                  <strong style={{ display: 'block', fontSize: '1.22rem', color: '#fbbf24' }}>
                    {certificationCourses.length}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>Certification</span>
                </button>
                <button
                  type="button"
                  className="hero-stat-tile"
                  onClick={() => { setActiveFilter('comp'); document.getElementById('portal-split')?.scrollIntoView({ behavior: 'smooth' }); }}
                  style={{ cursor: 'pointer', color: 'inherit' }}
                >
                  <strong style={{ display: 'block', fontSize: '1.22rem', color: '#7dd3fc' }}>
                    {completionCourses.length}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>Completion</span>
                </button>
                <button
                  type="button"
                  className="hero-stat-tile"
                  onClick={() => { setActiveFilter('mocks'); document.getElementById('portal-split')?.scrollIntoView({ behavior: 'smooth' }); }}
                  style={{ cursor: 'pointer', color: 'inherit' }}
                >
                  <strong style={{ display: 'block', fontSize: '1.22rem', color: '#c4b5fd' }}>
                    {mockTests.length}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>Mock Tests</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4-Column Platform Highlights Strip */}
          <div className="highlights-strip">
            <div className="highlight-tile">
              <div className="highlight-icon">
                <Video size={18} color="#7dd3fc" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#f8fafc' }}>Smart Video Player</div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                  Auto-saves pause position &amp; streams smoothly
                </div>
              </div>
            </div>

            <div className="highlight-tile">
              <div className="highlight-icon">
                <FileCheck2 size={18} color="#34d399" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#f8fafc' }}>Full-Screen CBT Mocks</div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                  Live countdown, +marks &amp; negative marking
                </div>
              </div>
            </div>

            <div className="highlight-tile">
              <div className="highlight-icon">
                <ShieldCheck size={18} color="#fbbf24" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#f8fafc' }}>Verified Certificates</div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                  Publicly verifiable IDs on course &amp; exam pass
                </div>
              </div>
            </div>

            <div className="highlight-tile">
              <div className="highlight-icon">
                <Sparkles size={18} color="#c4b5fd" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#f8fafc' }}>Free Courses &amp; 1st Mock</div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                  Preview Module 1 &amp; start learning at ₹0
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== CATALOG SECTION ==================== */}
      <section id="portal-split" className="container" style={{ paddingTop: 28, paddingBottom: 52 }}>
        {/* Filter Pills & Active Search Indicator */}
        {!loading && totalCatalogItems > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div className="filter-pills-bar" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`filter-pill ${activeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setActiveFilter('all')}
              >
                All ({totalCatalogItems})
              </button>
              {freeCourses.length > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${activeFilter === 'free' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('free')}
                >
                  <Sparkles size={13} /> Free Courses ({freeCourses.length})
                </button>
              )}
              {completionCourses.length > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${activeFilter === 'comp' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('comp')}
                >
                  <BookOpen size={13} /> Completion ({completionCourses.length})
                </button>
              )}
              {certificationCourses.length > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${activeFilter === 'cert' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('cert')}
                >
                  <Award size={13} /> Certification ({certificationCourses.length})
                </button>
              )}
              {mockTests.length > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${activeFilter === 'mocks' ? 'active' : ''}`}
                  onClick={() => setActiveFilter('mocks')}
                >
                  <FileCheck2 size={13} /> Mock Tests ({mockTests.length})
                </button>
              )}
            </div>

            {search && (
              <button className="btn btn-outline btn-sm" onClick={() => setSearchParams({})}>
                Search: &quot;{search}&quot; — Clear ×
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: 56, color: '#94a3b8' }}>
            Loading courses &amp; mock tests...
          </div>
        ) : totalCatalogItems === 0 ? (
          <div className="card animate-in" style={{ textAlign: 'center', padding: 54, maxWidth: 620, margin: '0 auto' }}>
            <GraduationCap size={44} color="#7dd3fc" style={{ marginBottom: 12 }} />
            <h2 style={{ marginBottom: 8 }}>Courses &amp; Mock Tests Coming Soon</h2>
            <p style={{ color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.6 }}>
              No courses or mock tests have been published yet. Once published by the Admin,
              Free Courses, Certification Courses, Completion Courses, and CBT Mock Tests will
              appear here automatically.
            </p>
          </div>
        ) : (
          <div className={hasLeftCourses && showMocks ? 'split-landing' : ''}>
            {/* LEFT SIDE: Free Courses, Completion Courses & Certification Courses */}
            {hasLeftCourses && (
              <div style={{ display: 'grid', gap: 22 }}>
                {showFree && (
                  <div className="split-column animate-in" style={{ borderColor: 'rgba(52, 211, 153, 0.32)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.18rem' }}>
                        <Sparkles size={19} color="#34d399" /> Free Courses ({freeCourses.length})
                      </h2>
                      <span className="badge badge-free">100% Free Access</span>
                    </div>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {freeCourses.map((c, idx) => renderCourseCard(c, idx))}
                    </div>
                  </div>
                )}

                {showComp && (
                  <div className="split-column animate-in" style={{ animationDelay: '0.08s' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.18rem' }}>
                        <BookOpen size={19} color="#7dd3fc" /> Completion Courses ({completionCourses.length})
                      </h2>
                      <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>Study &amp; Earn Completion Certificate</span>
                    </div>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {completionCourses.map((c, idx) => renderCourseCard(c, idx))}
                    </div>
                  </div>
                )}

                {showCert && (
                  <div className="split-column animate-in" style={{ animationDelay: '0.14s' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.18rem' }}>
                        <Award size={19} color="#fbbf24" /> Certification Courses ({certificationCourses.length})
                      </h2>
                      <span style={{ fontSize: '0.76rem', color: '#fde68a' }}>100% Study + CBT Exam → Verified Cert</span>
                    </div>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {certificationCourses.map((c, idx) => renderCourseCard(c, idx))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* RIGHT SIDE: Mock Tests */}
            {showMocks && (
              <div className="split-column animate-in" style={{ animationDelay: '0.16s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '1.18rem' }}>
                    <FileCheck2 size={20} color="#34d399" /> Mock Tests ({mockTests.length})
                  </h2>
                  <Link to="/mock-tests" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#7dd3fc' }}>
                    All &amp; Scores →
                  </Link>
                </div>

                <div style={{ display: 'grid', gap: 14 }}>
                  {mockTests.map((test, idx) => (
                    <div
                      key={test.id}
                      className="card animate-in"
                      style={{
                        animationDelay: `${0.18 + idx * 0.04}s`,
                        padding: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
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

                      <h3 style={{ fontSize: '0.98rem', lineHeight: 1.32, color: '#f8fafc' }}>{test.title}</h3>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.78rem', fontWeight: 600, color: '#cbd5e1' }}>
                        <span>{test.questionCount} Qs</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Clock size={12} color="#7dd3fc" /> {test.durationMinutes}m
                        </span>
                        <span style={{ color: '#34d399' }}>+{test.marksPerQuestion}</span>
                        <span style={{ color: '#f87171', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <AlertTriangle size={12} /> -{test.negativeMarks}
                        </span>
                      </div>

                      <div style={{ marginTop: 2 }}>
                        {test.isUnlocked ? (
                          <Link
                            to={`/mock-tests/${test.id}/attempt`}
                            className="btn btn-emerald btn-sm"
                            style={{ width: '100%' }}
                          >
                            <Play size={14} /> Start Full-Screen CBT
                          </Link>
                        ) : (
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ width: '100%' }}
                            disabled={buyingId === test.id}
                            onClick={() => handleBuyMock(test)}
                          >
                            {buyingId === test.id
                              ? 'Opening Checkout...'
                              : `Buy & Start — ₹${Number(test.price).toFixed(0)}`}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 3-STEP LEARNING JOURNEY ==================== */}
        <div className="journey-grid animate-in">
          <div className="journey-step">
            <div className="journey-num">1</div>
            <h3 style={{ fontSize: '1rem', marginBottom: 6, color: '#f8fafc' }}>Preview &amp; Enroll Easily</h3>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', lineHeight: 1.55 }}>
              Watch Module 1 previews, start any Free Course instantly, or enroll securely via Razorpay or center cash counter.
            </p>
          </div>
          <div className="journey-step">
            <div className="journey-num">2</div>
            <h3 style={{ fontSize: '1rem', marginBottom: 6, color: '#f8fafc' }}>Learn &amp; Practice Full-Screen CBT</h3>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', lineHeight: 1.55 }}>
              Resume lectures right where you paused and sharpen exam speed with timed negative-marking CBT mock tests.
            </p>
          </div>
          <div className="journey-step">
            <div className="journey-num">3</div>
            <h3 style={{ fontSize: '1rem', marginBottom: 6, color: '#f8fafc' }}>Earn Verifiable Certificates</h3>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', lineHeight: 1.55 }}>
              Unlock printable Completion &amp; Certification certificates backed by unique public verification codes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
