import { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Award,
  ArrowLeft,
  Sparkles,
  Play,
  ShieldCheck,
  Lock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  BookOpen,
  FileText,
  Layers,
} from 'lucide-react';
import api, { resolveVideoUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function CoursePlayerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const videoRef = useRef(null);
  const lastSavedSecRef = useRef(0);

  const [detail, setDetail] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [activePanelTab, setActivePanelTab] = useState('overview'); // 'overview' | 'certificate'
  const [openModules, setOpenModules] = useState({});
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const formatTimestamp = (secs) => {
    const s = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const persistPosition = async (lessonId, seconds, silent = true) => {
    if (!user || !lessonId) return;
    const sec = Math.floor(seconds || 0);
    if (sec < 1) return;
    lastSavedSecRef.current = sec;
    try {
      await api.post(`/learning/lessons/${lessonId}/progress`, { watchedSeconds: sec });
      setDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sections: prev.sections.map((s) => ({
            ...s,
            lessons: s.lessons.map((l) => (l.id === lessonId ? { ...l, watchedSeconds: sec } : l)),
          })),
        };
      });
      setActiveLesson((prev) => (prev && prev.id === lessonId ? { ...prev, watchedSeconds: sec } : prev));
      if (!silent) showToast(`Paused & saved at ${formatTimestamp(sec)}`);
    } catch {
      // ignore network blips during background save
    }
  };

  const loadCourse = async () => {
    try {
      const { data } = await api.get(`/courses/${id}`);
      setDetail(data);
      const secs = data.sections || [];
      const initialOpen = {};
      secs.forEach((s) => {
        initialOpen[s.id] = true;
      });
      setOpenModules(initialOpen);

      const allLessons = secs.flatMap((s) => s.lessons || []);
      const lastPaused = allLessons.find((l) => (l.watchedSeconds || 0) > 0 && !l.isCompleted);
      const firstLesson = lastPaused || allLessons[0] || null;
      setActiveLesson((prev) => prev || firstLesson);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourse();
  }, [id]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeLesson]);

  const switchLesson = (targetLesson) => {
    if (!targetLesson) return;
    if (videoRef.current && activeLesson && videoRef.current.currentTime > 1) {
      persistPosition(activeLesson.id, videoRef.current.currentTime, true);
    }
    setActiveLesson(targetLesson);
  };

  const handleMarkComplete = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (!activeLesson) return;

    try {
      const { data } = await api.post(`/learning/lessons/${activeLesson.id}/complete`);
      await refreshProfile();

      setDetail((prev) => {
        if (!prev) return prev;
        const updatedSections = prev.sections.map((sec) => ({
          ...sec,
          lessons: sec.lessons.map((l) =>
            l.id === activeLesson.id ? { ...l, isCompleted: true } : l
          ),
        }));
        return {
          ...prev,
          isEnrolled: true,
          progressPercent: data.progressPercent,
          sections: updatedSections,
        };
      });
      setActiveLesson((prev) => (prev ? { ...prev, isCompleted: true } : prev));
      showToast(`Lesson marked complete! (${data.progressPercent}% done)`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update progress.');
    }
  };

  const handleClaimCompletionCert = async () => {
    try {
      await api.post(`/learning/courses/${detail.course.id}/claim-completion-certificate`);
      navigate('/certificates');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not claim certificate.');
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center', color: '#94a3b8' }}>
        Loading theatre video player...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center', color: '#cbd5e1' }}>
        Course not found.
      </div>
    );
  }

  const { course, sections, progressPercent, hasQuiz } = detail;
  const flatLessons = sections.flatMap((sec) =>
    (sec.lessons || []).map((l) => ({ ...l, _sectionTitle: sec.title }))
  );
  const currentIdx = flatLessons.findIndex((l) => l.id === activeLesson?.id);
  const prevLesson = currentIdx > 0 ? flatLessons[currentIdx - 1] : null;
  const nextLesson = currentIdx >= 0 && currentIdx < flatLessons.length - 1 ? flatLessons[currentIdx + 1] : null;
  const completedCount = flatLessons.filter((l) => l.isCompleted).length;
  const resolvedSrc = resolveVideoUrl(activeLesson?.videoUrl);
  const learnBullets = (course.whatYouWillLearn || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  const isCloudflare = (activeLesson?.videoStorageType || '').toLowerCase().includes('cloudflare');

  return (
    <div style={{ minHeight: 'calc(100vh - 68px)' }}>
      <div className="player-layout">
        {/* ==================== LEFT: CINEMA THEATRE & LESSON DECK ==================== */}
        <div className="player-main">
          {/* Top Breadcrumb & Prev/Next Bar */}
          <div className="player-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Link
                to={`/courses/${course.id}`}
                className="btn btn-outline btn-sm"
                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              >
                <ArrowLeft size={14} /> {course.title}
              </Link>
              {currentIdx >= 0 && (
                <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
                  {flatLessons[currentIdx]?._sectionTitle} • Lesson {currentIdx + 1} of {flatLessons.length}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!prevLesson}
                style={{ opacity: prevLesson ? 1 : 0.4 }}
                onClick={() => switchLesson(prevLesson)}
              >
                <ChevronLeft size={15} /> Prev
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!nextLesson}
                style={{ opacity: nextLesson ? 1 : 0.4 }}
                onClick={() => switchLesson(nextLesson)}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* Rounded Cinematic Video Theatre Frame */}
          <div className="player-video-frame">
            {resolvedSrc ? (
              <video
                ref={videoRef}
                key={activeLesson?.id || resolvedSrc}
                controls
                controlsList="nodownload"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                src={resolvedSrc}
                onError={async () => {
                  if (activeLesson?.id && !activeLesson._tokenRefreshed) {
                    try {
                      const { data } = await api.get(`/videos/sign/${id}/${activeLesson.id}`);
                      if (data?.signedUrl) {
                        setActiveLesson((prev) =>
                          prev && prev.id === activeLesson.id
                            ? { ...prev, videoUrl: data.signedUrl, _tokenRefreshed: true }
                            : prev
                        );
                      }
                    } catch {
                      showToast('Video access denied or expired. Please reload.');
                    }
                  }
                }}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  vid.playbackRate = playbackRate;
                  const saved = activeLesson?.watchedSeconds || 0;
                  if (saved > 1 && (!vid.duration || saved < vid.duration - 2)) {
                    vid.currentTime = saved;
                    lastSavedSecRef.current = saved;
                    showToast(`Resumed from ${formatTimestamp(saved)}`);
                  } else {
                    lastSavedSecRef.current = 0;
                  }
                }}
                onPause={(e) => {
                  const vid = e.currentTarget;
                  if (activeLesson && !vid.ended && vid.currentTime > 1) {
                    persistPosition(activeLesson.id, vid.currentTime, false);
                  }
                }}
                onTimeUpdate={(e) => {
                  const sec = Math.floor(e.currentTarget.currentTime);
                  if (activeLesson && sec > 0 && Math.abs(sec - lastSavedSecRef.current) >= 10) {
                    persistPosition(activeLesson.id, sec, true);
                  }
                }}
                onEnded={() => {
                  if (user && activeLesson) {
                    persistPosition(activeLesson.id, 0, true);
                    if (!activeLesson.isCompleted) {
                      handleMarkComplete();
                    }
                  }
                }}
              >
                Your browser does not support HTML5 video streaming.
              </video>
            ) : (
              <div style={{ color: '#94a3b8', textAlign: 'center', padding: 36 }}>
                <Play size={46} style={{ opacity: 0.45, marginBottom: 10 }} />
                <p style={{ fontSize: '0.92rem' }}>No video attached to this lesson yet.</p>
              </div>
            )}
          </div>

          {/* Liquid Metal Lesson Control Deck + Tabs */}
          <div className="player-deck">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 16,
              }}
            >
              <div style={{ minWidth: 220, flex: 1 }}>
                <h1 style={{ fontSize: '1.42rem', color: '#f8fafc', lineHeight: 1.25, marginBottom: 8 }}>
                  {activeLesson?.title || 'Select a lesson'}
                </h1>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: '0.78rem', color: '#94a3b8' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 10px',
                      borderRadius: 999,
                      background: isCloudflare ? 'rgba(16, 185, 129, 0.14)' : 'rgba(125, 211, 252, 0.14)',
                      border: `1px solid ${isCloudflare ? 'rgba(52, 211, 153, 0.35)' : 'rgba(125, 211, 252, 0.32)'}`,
                      color: isCloudflare ? '#6ee7b7' : '#bae6fd',
                      fontWeight: 700,
                    }}
                  >
                    <ShieldCheck size={13} />
                    {isCloudflare ? 'Cloudflare R2 CDN • Secured' : 'Authenticated Stream • HTTP 206'}
                  </span>
                  {activeLesson && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={13} /> {Math.max(1, Math.round((activeLesson.durationSeconds || 600) / 60))} min
                    </span>
                  )}
                  {!activeLesson?.isCompleted && (activeLesson?.watchedSeconds || 0) > 1 && (
                    <span style={{ color: '#7dd3fc', fontWeight: 700 }}>
                      • Saved at {formatTimestamp(activeLesson.watchedSeconds)}
                    </span>
                  )}
                </div>
              </div>

              {/* Segmented Speed Control + Mark Complete */}
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="speed-segment" title="Playback Speed">
                  {PLAYBACK_SPEEDS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      className={`speed-pill ${playbackRate === rate ? 'active' : ''}`}
                      onClick={() => setPlaybackRate(rate)}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className={`btn ${activeLesson?.isCompleted ? 'btn-emerald' : 'btn-primary'}`}
                  onClick={handleMarkComplete}
                >
                  <CheckCircle2 size={16} />
                  {activeLesson?.isCompleted ? 'Completed' : 'Mark Complete'}
                </button>
              </div>
            </div>

            {/* Panel Tabs */}
            <div className="player-tabs">
              <button
                type="button"
                className={`player-tab-btn ${activePanelTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActivePanelTab('overview')}
              >
                <FileText size={15} /> Overview &amp; Notes
              </button>
              <button
                type="button"
                className={`player-tab-btn ${activePanelTab === 'certificate' ? 'active' : ''}`}
                onClick={() => setActivePanelTab('certificate')}
              >
                <Award size={15} />
                {course.contentType === 'CourseWithCertification' ? 'Certification Exam' : 'Certificate & Progress'}
              </button>
            </div>

            {/* Tab 1: Overview */}
            {activePanelTab === 'overview' && (
              <div style={{ display: 'grid', gap: 16 }}>
                <p style={{ color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.65 }}>
                  {activeLesson?.description ||
                    course.description ||
                    'Watch this lecture carefully — your pause position is saved automatically so you can resume right where you left off.'}
                </p>

                {learnBullets.length > 0 && (
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(226, 232, 240, 0.12)',
                      borderRadius: 14,
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                      What You Will Master
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                      {learnBullets.map((item, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', color: '#e2e8f0' }}>
                          <CheckCircle2 size={14} color="#34d399" style={{ flexShrink: 0 }} />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Certification / Progress */}
            {activePanelTab === 'certificate' && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  padding: 18,
                  borderRadius: 14,
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(226, 232, 240, 0.14)',
                }}
              >
                <div style={{ minWidth: 240, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Award size={19} color="#fbbf24" />
                    <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>
                      {course.contentType === 'CourseWithCertification'
                        ? 'Final Certification Exam & Verified Certificate'
                        : 'Course Completion Certificate'}
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#94a3b8', lineHeight: 1.55 }}>
                    You have completed <strong style={{ color: '#f8fafc' }}>{completedCount} of {flatLessons.length}</strong> lessons ({progressPercent}%).
                    {progressPercent >= 100
                      ? ' You have unlocked your next milestone!'
                      : ' Finish all lessons to reach 100% and unlock your certificate.'}
                  </p>
                </div>

                {course.contentType === 'CourseWithCertification' && hasQuiz ? (
                  progressPercent >= 100 ? (
                    <Link to={`/quiz/${course.id}`} className="btn btn-gold">
                      <Award size={16} /> Take Certification Exam
                    </Link>
                  ) : (
                    <span className="badge badge-bestseller" style={{ padding: '8px 14px' }}>
                      <Lock size={13} /> Complete 100% to Unlock
                    </span>
                  )
                ) : progressPercent >= 100 ? (
                  <button type="button" className="btn btn-gold" onClick={handleClaimCompletionCert}>
                    <Award size={16} /> Claim Completion Certificate
                  </button>
                ) : (
                  <span className="badge badge-purple" style={{ padding: '8px 14px' }}>
                    {100 - progressPercent}% Remaining
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ==================== RIGHT: CURRICULUM DRAWER ==================== */}
        <aside className="player-sidebar">
          <div
            style={{
              padding: '18px 16px 16px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderBottom: '1px solid rgba(226, 232, 240, 0.14)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: '0.96rem', color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Layers size={16} color="#7dd3fc" /> Course Content
              </strong>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  color: progressPercent >= 100 ? '#34d399' : '#7dd3fc',
                  background: progressPercent >= 100 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(125, 211, 252, 0.14)',
                  padding: '2px 9px',
                  borderRadius: 999,
                }}
              >
                {progressPercent}%
              </span>
            </div>

            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: 10 }}>
              {completedCount} of {flatLessons.length} lessons completed
            </div>

            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>

            {course.contentType === 'CourseWithCertification' && hasQuiz ? (
              progressPercent >= 100 ? (
                <Link
                  to={`/quiz/${course.id}`}
                  className="btn btn-gold btn-sm"
                  style={{ width: '100%', marginTop: 14 }}
                >
                  <Award size={15} /> Take Certification Exam
                </Link>
              ) : (
                <div
                  style={{
                    marginTop: 12,
                    padding: '9px 11px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    fontSize: '0.76rem',
                    color: '#cbd5e1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <Lock size={14} color="#fbbf24" style={{ flexShrink: 0 }} />
                  Complete 100% to unlock Certification Exam
                </div>
              )
            ) : progressPercent >= 100 ? (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                style={{ width: '100%', marginTop: 14 }}
                onClick={handleClaimCompletionCert}
              >
                <Award size={15} /> Claim Completion Certificate
              </button>
            ) : null}
          </div>

          <div style={{ flex: 1 }}>
            {sections.map((sec, sIdx) => {
              const isOpen = openModules[sec.id] !== false;
              const secDone = (sec.lessons || []).filter((l) => l.isCompleted).length;
              return (
                <div key={sec.id}>
                  <button
                    type="button"
                    className="curriculum-module-btn"
                    onClick={() => setOpenModules((prev) => ({ ...prev, [sec.id]: !isOpen }))}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Module {sIdx + 1}
                      </span>
                      <span style={{ color: '#f8fafc' }}>{sec.title}</span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', color: '#94a3b8' }}>
                      <span>
                        {secDone}/{(sec.lessons || []).length}
                      </span>
                      {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </span>
                  </button>

                  {isOpen &&
                    (sec.lessons || []).map((lesson, idx) => {
                      const isActive = activeLesson?.id === lesson.id;
                      return (
                        <div
                          key={lesson.id}
                          className={`playlist-item ${isActive ? 'active' : ''}`}
                          onClick={() => switchLesson(lesson)}
                        >
                          {lesson.isCompleted ? (
                            <CheckCircle2 size={17} color="#34d399" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : isActive ? (
                            <Play size={16} color="#7dd3fc" fill="#7dd3fc" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <Circle size={17} color="#64748b" style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontSize: '0.86rem',
                                fontWeight: isActive ? 700 : 500,
                                color: isActive ? '#ffffff' : '#e2e8f0',
                                lineHeight: 1.35,
                              }}
                            >
                              {idx + 1}. {lesson.title}
                            </div>
                            <div
                              style={{
                                fontSize: '0.74rem',
                                color: '#94a3b8',
                                marginTop: 4,
                                display: 'flex',
                                gap: 8,
                                alignItems: 'center',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Clock size={11} /> {Math.max(1, Math.round((lesson.durationSeconds || 600) / 60))} min
                              </span>
                              {!lesson.isCompleted && (lesson.watchedSeconds || 0) > 1 && (
                                <span style={{ color: '#7dd3fc', fontWeight: 700 }}>
                                  • Paused {formatTimestamp(lesson.watchedSeconds)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              );
            })}
          </div>

          {!detail.isEnrolled && Number(course.price) > 0 && (
            <div
              style={{
                margin: 14,
                padding: 14,
                borderRadius: 12,
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(251, 191, 36, 0.4)',
                display: 'grid',
                gap: 10,
                fontSize: '0.8rem',
                color: '#fde68a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <Lock size={14} /> Preview: Only Module 1 is visible
              </div>
              <Link to={`/checkout/Course/${course.id}`} className="btn btn-emerald btn-sm" style={{ width: '100%' }}>
                Buy Full Course — ₹{Number(course.price).toLocaleString('en-IN')}
              </Link>
            </div>
          )}
        </aside>
      </div>

      {toast && (
        <div className="toast">
          <Sparkles size={18} color="#fbbf24" /> {toast}
        </div>
      )}
    </div>
  );
}
