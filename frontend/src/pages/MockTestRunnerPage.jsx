import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Clock,
  Flag,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Maximize2,
  Minimize2,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function MockTestRunnerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();

  const [test, setTest] = useState(null);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    api
      .get(`/mocktests/${id}/start`)
      .then((res) => {
        setTest(res.data);
        const secs = (res.data.durationMinutes || 20) * 60;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Unable to start mock test.');
      });
  }, [id, user]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Live countdown timer (starts once user clicks Start in Full Screen)
  useEffect(() => {
    if (!started || !test || result || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, test, result, secondsLeft > 0]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // ignore
    }
  };

  const handleStartFullScreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    } catch {
      // proceed
    }
    setStarted(true);
  };

  const handleSubmitTest = async () => {
    if (!test || submitting || result) return;
    setSubmitting(true);
    try {
      const timeTakenSeconds = Math.max(1, totalSeconds - secondsLeft);
      const { data } = await api.post(`/mocktests/${test.id}/submit`, {
        answers,
        timeTakenSeconds,
      });
      setResult(data);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      await refreshProfile();
      if (data.accuracyPercent >= 60) {
        confetti({ particleCount: 110, spread: 70, origin: { y: 0.6 } });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit test.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (error) {
    return (
      <div className="container" style={{ padding: '64px 24px', maxWidth: 560, textAlign: 'center' }}>
        <div className="card" style={{ padding: 36 }}>
          <AlertCircle size={44} color="#f59e0b" style={{ marginBottom: 12 }} />
          <h2>Mock Test Locked</h2>
          <p style={{ color: '#6b7280', margin: '10px 0 22px' }}>{error}</p>
          <Link to="/mock-tests" className="btn btn-primary">
            Go to Mock Tests to Purchase
          </Link>
        </div>
      </div>
    );
  }

  if (!test) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#cbd5e1' }}>
        Preparing CBT Mock Test environment...
      </div>
    );
  }

  // Full-Screen Pre-Exam Instructions Gate
  if (!started && !result) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ padding: 36, maxWidth: 620, width: '100%' }}>
          <span className="badge badge-purple" style={{ marginBottom: 12 }}>
            <ShieldCheck size={13} /> {test.examCategory} • Full-Screen CBT Mock Test
          </span>
          <h1 style={{ fontSize: '1.7rem', marginBottom: 10 }}>{test.title}</h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.92rem', marginBottom: 20 }}>
            This mock test runs in full-screen CBT exam mode with live countdown timer, question
            palette, and negative marking.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 24 }}>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Questions</div>
              <strong>{test.questions.length}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Duration</div>
              <strong>{test.durationMinutes}m</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Correct</div>
              <strong style={{ color: '#34d399' }}>+{test.marksPerQuestion}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Wrong</div>
              <strong style={{ color: '#f87171' }}>-{test.negativeMarks}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button className="btn btn-emerald btn-lg" style={{ flex: 1 }} onClick={handleStartFullScreen}>
              <Maximize2 size={17} /> Start Mock Test in Full Screen
            </button>
            <Link to="/mock-tests" className="btn btn-outline btn-lg">
              Cancel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Post-Submission Detailed Scorecard & Explanations
  if (result) {
    return (
      <div className="container" style={{ padding: '36px 24px', maxWidth: 960 }}>
        <div className="card" style={{ padding: 32, marginBottom: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
            <div>
              <span className="badge badge-purple" style={{ marginBottom: 8 }}>
                {result.examCategory} • CBT Scorecard
              </span>
              <h1>{result.mockTestTitle}</h1>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Link to="/mock-tests" className="btn btn-outline">
                All Mock Tests
              </Link>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                  setMarkedForReview({});
                  setCurrentIndex(0);
                  setSecondsLeft(totalSeconds);
                }}
              >
                <RotateCcw size={16} /> Re-Attempt
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14 }}>
            <div style={{ background: '#f5f0ff', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#6d28d9', fontWeight: 700 }}>Net Score</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#4c1d95' }}>
                {result.scoreObtained} / {result.maxScore}
              </div>
            </div>
            <div style={{ background: '#ecfdf5', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#059669', fontWeight: 700 }}>Accuracy</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#065f46' }}>
                {result.accuracyPercent}%
              </div>
            </div>
            <div style={{ background: '#f0fdf4', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#15803d', fontWeight: 700 }}>Correct</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#166534' }}>
                {result.correctCount}
              </div>
            </div>
            <div style={{ background: 'rgba(239, 68, 68, 0.16)', border: '1px solid rgba(248, 113, 113, 0.35)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#fca5a5', fontWeight: 700 }}>Wrong (Negative)</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f87171' }}>
                {result.wrongCount}
              </div>
            </div>
          </div>
        </div>

        <h2 style={{ marginBottom: 16 }}>Detailed Question-by-Question Solutions</h2>
        <div style={{ display: 'grid', gap: 16 }}>
          {result.questionReviews.map((q, idx) => (
            <div key={q.questionId} className="card" style={{ padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="badge badge-purple">
                  Q{idx + 1} • {q.sectionName}
                </span>
                {q.isCorrect ? (
                  <span style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircle2 size={17} /> Correct (+{test.marksPerQuestion})
                  </span>
                ) : q.isSkipped ? (
                  <span style={{ color: '#6a6f73', fontWeight: 700 }}>Skipped (0)</span>
                ) : (
                  <span style={{ color: '#dc2626', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <XCircle size={17} /> Wrong (-{test.negativeMarks})
                  </span>
                )}
              </div>

              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 12 }}>{q.questionText}</div>

              <div style={{ display: 'grid', gap: 6, marginBottom: 12, fontSize: '0.9rem' }}>
                {[
                  ['A', q.optionA],
                  ['B', q.optionB],
                  ['C', q.optionC],
                  ['D', q.optionD],
                ].map(([letter, text]) => {
                  const isRight = q.correctOption === letter;
                  const isPicked = q.selectedOption === letter;
                  let bg = '#fff';
                  let border = '#e5e7eb';
                  if (isRight) {
                    bg = '#ecfdf5';
                    border = '#10b981';
                  } else if (isPicked && !isRight) {
                    bg = '#fef2f2';
                    border = '#ef4444';
                  }
                  return (
                    <div
                      key={letter}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: `1.5px solid ${border}`,
                        background: bg,
                      }}
                    >
                      <strong>{letter}.</strong> {text} {isRight && ' ✓ (Correct Answer)'}{' '}
                      {isPicked && !isRight && ' ✗ (Your Answer)'}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, fontSize: '0.88rem', color: '#334155' }}>
                  <strong>Solution:</strong> {q.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const question = test.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;

  return (
    <div>
      {/* CBT Top Exam Bar */}
      <div style={{ background: '#1c1d1f', color: '#fff', padding: '14px 0', borderBottom: '2px solid #a435f0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="badge badge-bestseller" style={{ marginRight: 10 }}>
              {test.examCategory}
            </span>
            <strong>{test.title}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: secondsLeft < 120 ? '#dc2626' : '#334155',
                padding: '6px 14px',
                borderRadius: 8,
                fontWeight: 800,
                fontSize: '1rem',
              }}
            >
              <Clock size={17} /> {formatTime(secondsLeft)}
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={toggleFullscreen} title="Toggle Full Screen">
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button className="btn btn-emerald btn-sm" onClick={handleSubmitTest} disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Test'}
            </button>
          </div>
        </div>
      </div>

      {/* CBT Workspace: Question Area + Question Palette */}
      <div className="container" style={{ padding: '28px 24px', display: 'grid', gridTemplateColumns: '1fr 310px', gap: 24, alignItems: 'start' }}>
        {/* Left: Active Question */}
        <div className="card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid #e5e7eb', paddingBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="badge badge-purple">{question.sectionName}</span>
              <strong>
                Question {currentIndex + 1} of {test.questions.length}
              </strong>
            </div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              <span style={{ color: '#059669' }}>+{test.marksPerQuestion}</span> /{' '}
              <span style={{ color: '#dc2626' }}>-{test.negativeMarks}</span>
            </div>
          </div>

          <h2 style={{ fontSize: '1.18rem', lineHeight: 1.5, marginBottom: 22 }}>{question.questionText}</h2>

          <div style={{ display: 'grid', gap: 12, marginBottom: 28 }}>
            {[
              ['A', question.optionA],
              ['B', question.optionB],
              ['C', question.optionC],
              ['D', question.optionD],
            ].map(([letter, text]) => {
              const selected = answers[question.id] === letter;
              return (
                <label
                  key={letter}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '14px 16px',
                    borderRadius: 10,
                    border: selected ? '2px solid #a435f0' : '1.5px solid #d1d7dc',
                    background: selected ? '#f5f0ff' : '#fff',
                    cursor: 'pointer',
                    fontWeight: selected ? 600 : 400,
                  }}
                >
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    checked={selected}
                    onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: letter }))}
                  />
                  <span>
                    <strong>{letter}.</strong> {text}
                  </span>
                </label>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #e5e7eb', paddingTop: 18 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[question.id];
                    return next;
                  })
                }
              >
                Clear Response
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setMarkedForReview((prev) => ({ ...prev, [question.id]: !prev[question.id] }));
                }}
              >
                <Flag size={14} color="#7c3aed" />{' '}
                {markedForReview[question.id] ? 'Unmark Review' : 'Mark for Review'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} /> Previous
              </button>
              {currentIndex < test.questions.length - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setCurrentIndex((i) => i + 1)}
                >
                  Save &amp; Next <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={handleSubmitTest}
                  disabled={submitting}
                >
                  Finish &amp; Submit
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Classic SSC / Banking Question Palette */}
        <aside className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Question Palette</h3>
          <div style={{ display: 'flex', gap: 12, fontSize: '0.76rem', marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{ color: '#059669', fontWeight: 700 }}>● Answered ({answeredCount})</span>
            <span style={{ color: '#7c3aed', fontWeight: 700 }}>
              ● Review ({Object.values(markedForReview).filter(Boolean).length})
            </span>
            <span style={{ color: '#64748b', fontWeight: 700 }}>
              ● Left ({test.questions.length - answeredCount})
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 20 }}>
            {test.questions.map((q, idx) => {
              const isAns = !!answers[q.id];
              const isRev = !!markedForReview[q.id];
              const isCur = idx === currentIndex;

              let bg = '#f1f5f9';
              let color = '#1e293b';
              if (isRev) {
                bg = '#7c3aed';
                color = '#fff';
              } else if (isAns) {
                bg = '#10b981';
                color = '#fff';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    border: isCur ? '2.5px solid #1c1d1f' : '1px solid #cbd5e1',
                    background: bg,
                    color,
                    fontWeight: 700,
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button className="btn btn-emerald" style={{ width: '100%' }} onClick={handleSubmitTest} disabled={submitting}>
            Submit Mock Test
          </button>
        </aside>
      </div>
    </div>
  );
}
