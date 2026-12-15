import { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Award,
  ArrowLeft,
  Sparkles,
  Play,
  HardDrive,
  Lock,
} from 'lucide-react';
import api, { resolveVideoUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CoursePlayerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const videoRef = useRef(null);
  const lastSavedSecRef = useRef(0);

  const [detail, setDetail] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const formatTimestamp = (secs) => {
    const s = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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
      const allLessons = (data.sections || []).flatMap((s) => s.lessons || []);
      // Resume the last paused incomplete lesson if one exists; otherwise first lesson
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

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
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

  if (loading) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center' }}>
        Loading theatre video player...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="container" style={{ padding: 64, textAlign: 'center' }}>
        Course not found.
      </div>
    );
  }

  const { course, sections, progressPercent, hasQuiz } = detail;
  const resolvedSrc = resolveVideoUrl(activeLesson?.videoUrl);

  return (
    <div>
      <div className="player-layout">
        {/* Left: Video Stage & Lesson Controls */}
        <div className="player-main">
          <div className="video-stage">
            {resolvedSrc ? (
              <video
                ref={videoRef}
                key={activeLesson?.id || resolvedSrc}
                controls
                controlsList="nodownload"
                src={resolvedSrc}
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
              <div style={{ color: '#fff', textAlign: 'center', padding: 32 }}>
                <Play size={44} style={{ opacity: 0.6, marginBottom: 10 }} />
                <p>No video attached to this lesson yet.</p>
              </div>
            )}
          </div>

          <div style={{ padding: '22px 26px' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                marginBottom: 14,
              }}
            >
              <div>
                <Link
                  to={`/courses/${course.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.84rem',
                    color: '#38bdf8',
                    fontWeight: 700,
                    marginBottom: 6,
                  }}
                >
                  <ArrowLeft size={14} /> {course.title}
                </Link>
                <h1 style={{ fontSize: '1.5rem', color: '#f8fafc' }}>{activeLesson?.title || 'Select a lesson'}</h1>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  className="select-input"
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  title="Playback Speed"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x Normal</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x Fast</option>
                </select>

                <button
                  className={`btn ${activeLesson?.isCompleted ? 'btn-emerald' : 'btn-primary'}`}
                  onClick={handleMarkComplete}
                >
                  <CheckCircle2 size={17} />
                  {activeLesson?.isCompleted ? 'Completed' : 'Mark Complete'}
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(56, 189, 248, 0.16)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#bae6fd',
                padding: '5px 12px',
                borderRadius: 999,
                fontSize: '0.78rem',
                fontWeight: 700,
                marginBottom: 14,
              }}
            >
              <HardDrive size={14} /> Storage Source: {activeLesson?.videoStorageType || 'Local'} (HTTP 206 Range Stream)
            </div>

            <p style={{ color: '#cbd5e1', fontSize: '0.94rem', maxWidth: 760, lineHeight: 1.6 }}>
              {activeLesson?.description || 'Watch the lesson and mark it complete to track your progress.'}
            </p>
          </div>
        </div>

        {/* Right: Course Content Playlist Sidebar */}
        <aside className="player-sidebar">
          <div
            style={{
              padding: '16px',
              background: 'rgba(255, 255, 255, 0.06)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: '0.95rem', color: '#f8fafc' }}>Course Content</strong>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#38bdf8' }}>
                {progressPercent}% complete
              </span>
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
                  <Award size={16} /> Take Certification Exam
                </Link>
              ) : (
                <div
                  style={{
                    marginTop: 12,
                    padding: '9px 11px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    fontSize: '0.78rem',
                    color: '#cbd5e1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Lock size={14} color="#fbbf24" style={{ flexShrink: 0 }} />
                  Complete all lessons (100%) to unlock Certification Exam
                </div>
              )
            ) : progressPercent >= 100 ? (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                style={{ width: '100%', marginTop: 14 }}
                onClick={async () => {
                  try {
                    await api.post(`/learning/courses/${course.id}/claim-completion-certificate`);
                    navigate('/certificates');
                  } catch (err) {
                    showToast(err.response?.data?.message || 'Could not claim certificate.');
                  }
                }}
              >
                <Award size={16} /> Claim Completion Certificate
              </button>
            ) : null}
          </div>

          {sections.map((sec) => (
            <div key={sec.id}>
              <div
                style={{
                  padding: '11px 16px',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#bae6fd',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                {sec.title}
              </div>
              {sec.lessons.map((lesson, idx) => {
                const isActive = activeLesson?.id === lesson.id;
                return (
                  <div
                    key={lesson.id}
                    className={`playlist-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      if (videoRef.current && activeLesson && videoRef.current.currentTime > 1) {
                        persistPosition(activeLesson.id, videoRef.current.currentTime, true);
                      }
                      setActiveLesson(lesson);
                    }}
                  >
                    {lesson.isCompleted ? (
                      <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <Circle size={18} color="#9ca3af" style={{ flexShrink: 0, marginTop: 2 }} />
                    )}
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: isActive ? 700 : 500 }}>
                        {idx + 1}. {lesson.title}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2, display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span>{Math.max(1, Math.round(lesson.durationSeconds / 60))} min</span>
                        {!lesson.isCompleted && (lesson.watchedSeconds || 0) > 1 && (
                          <span style={{ color: '#38bdf8', fontWeight: 700 }}>
                            • Paused at {formatTimestamp(lesson.watchedSeconds)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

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
                fontSize: '0.82rem',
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
