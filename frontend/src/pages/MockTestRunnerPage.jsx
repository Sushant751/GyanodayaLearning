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
  const [agreedInstructions, setAgreedInstructions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [visited, setVisited] = useState({});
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
    if (!started || !test?.questions?.length) return;
    const q = test.questions[currentIndex];
    if (q) {
      setVisited((prev) => (prev[q.id] ? prev : { ...prev, [q.id]: true }));
    }
  }, [started, currentIndex, test]);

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
    const customLines = (test.instructions || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const instructionItems =
      customLines.length > 0
        ? customLines
        : [
            `Total Questions: ${test.questions.length} | Duration: ${test.durationMinutes} minutes.`,
            `Marking Scheme: +${test.marksPerQuestion} marks for each correct answer and -${test.negativeMarks} marks for each wrong answer (0 for unattempted).`,
            'Use the Question Palette on the right to jump between questions or track Answered, Not Answered, Review, and Not Attended questions.',
            'The countdown timer auto-submits the test when time runs out.',
            'Do not refresh the page or exit full-screen mode during the mock test.',
          ];

    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ padding: 34, maxWidth: 720, width: '100%' }}>
          <span className="badge badge-purple" style={{ marginBottom: 12 }}>
            <ShieldCheck size={13} /> {test.examCategory} • Full-Screen CBT Mock Test
          </span>
          <h1 style={{ fontSize: '1.7rem', marginBottom: 8 }}>{test.title}</h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: 18 }}>
            Please read all exam instructions carefully before starting.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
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

          <div
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(226, 232, 240, 0.18)',
              borderRadius: 14,
              padding: '16px 20px',
              marginBottom: 18,
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#7dd3fc', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Exam Instructions
            </div>
            <ol style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 7, fontSize: '0.88rem', color: '#e2e8f0', lineHeight: 1.5 }}>
              {instructionItems.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 20,
              fontSize: '0.88rem',
              fontWeight: 600,
              color: '#f8fafc',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={agreedInstructions}
              onChange={(e) => setAgreedInstructions(e.target.checked)}
            />
            I have read and understood all the exam instructions.
          </label>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              className="btn btn-emerald btn-lg"
              style={{ flex: 1, opacity: agreedInstructions ? 1 : 0.5 }}
              disabled={!agreedInstructions}
              onClick={handleStartFullScreen}
            >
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
                  setVisited({});
                  setCurrentIndex(0);
                  setSecondsLeft(totalSeconds);
                }}
              >
                <RotateCcw size={16} /> Re-Attempt
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14 }}>
            <div style={{ background: 'rgba(125, 211, 252, 0.14)', border: '1px solid rgba(125, 211, 252, 0.32)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#bae6fd', fontWeight: 700 }}>Net Score</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f8fafc' }}>
                {result.scoreObtained} / {result.maxScore}
              </div>
            </div>
            <div style={{ background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(52, 211, 153, 0.35)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#6ee7b7', fontWeight: 700 }}>Accuracy</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#34d399' }}>
                {result.accuracyPercent}%
              </div>
            </div>
            <div style={{ background: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(74, 222, 128, 0.35)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#86efac', fontWeight: 700 }}>Correct</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#4ade80' }}>
                {result.correctCount}
              </div>
            </div>
            <div style={{ background: 'rgba(239, 68, 68, 0.16)', border: '1px solid rgba(248, 113, 113, 0.35)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#fca5a5', fontWeight: 700 }}>Wrong (Negative)</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f87171' }}>
                {result.wrongCount}
              </div>
            </div>
            <div style={{ background: 'rgba(148, 163, 184, 0.14)', border: '1px solid rgba(148, 163, 184, 0.32)', padding: 18, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 700 }}>Not Attended</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0' }}>
                {Math.max(0, (result.totalQuestions || 0) - (result.attemptedCount || 0))}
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
                  let bg = 'rgba(15, 23, 42, 0.55)';
                  let border = 'rgba(226, 232, 240, 0.16)';
                  let txtColor = '#e2e8f0';
                  if (isRight) {
                    bg = 'rgba(16, 185, 129, 0.18)';
                    border = 'rgba(52, 211, 153, 0.65)';
                    txtColor = '#d1fae5';
                  } else if (isPicked && !isRight) {
                    bg = 'rgba(239, 68, 68, 0.18)';
                    border = 'rgba(248, 113, 113, 0.65)';
                    txtColor = '#fee2e2';
                  }
                  return (
                    <div
                      key={letter}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: `1.5px solid ${border}`,
                        background: bg,
                        color: txtColor,
                      }}
                    >
                      <strong>{letter}.</strong> {text} {isRight && ' ✓ (Correct Answer)'}{' '}
                      {isPicked && !isRight && ' ✗ (Your Answer)'}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div
                  style={{
                    background: 'rgba(125, 211, 252, 0.1)',
                    border: '1px solid rgba(125, 211, 252, 0.25)',
                    padding: '11px 14px',
                    borderRadius: 10,
                    fontSize: '0.88rem',
                    color: '#e2e8f0',
                  }}
                >
                  <strong style={{ color: '#7dd3fc' }}>Solution:</strong> {q.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const question = test.questions[currentIndex];
  const answeredCount = test.questions.filter((q) => !!answers[q.id]).length;
  const reviewCount = test.questions.filter((q) => !!markedForReview[q.id]).length;
  const notAnsweredCount = test.questions.filter((q) => visited[q.id] && !answers[q.id] && !markedForReview[q.id]).length;
  const notAttendedCount = test.questions.filter((q) => !visited[q.id] && !answers[q.id] && !markedForReview[q.id]).length;

  // Unique exam sections with starting question index for quick section switching
  const sectionTabs = [];
  test.questions.forEach((q, idx) => {
    const name = q.sectionName || 'General';
    if (!sectionTabs.some((s) => s.name === name)) {
      sectionTabs.push({ name, startIndex: idx });
    }
  });

  return (
    <div style={{ minHeight: '100vh', width: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* CBT Top Exam Bar */}
      <div
        style={{
          background: 'rgba(9, 14, 26, 0.92)',
          backdropFilter: 'blur(20px)',
          color: '#fff',
          padding: '13px 28px',
          borderBottom: '1px solid rgba(226, 232, 240, 0.2)',
        }}
      >
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-bestseller">{test.examCategory}</span>
            <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>{test.title}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: secondsLeft < 120 ? 'rgba(220, 38, 38, 0.85)' : 'rgba(255, 255, 255, 0.12)',
                border: '1px solid rgba(226, 232, 240, 0.24)',
                padding: '6px 14px',
                borderRadius: 999,
                fontWeight: 800,
                fontSize: '0.96rem',
              }}
            >
              <Clock size={16} /> {formatTime(secondsLeft)}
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

      {/* Section Jump Bar (when multiple sections exist) */}
      {sectionTabs.length > 1 && (
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.72)',
            borderBottom: '1px solid rgba(226, 232, 240, 0.12)',
            padding: '10px 28px',
          }}
        >
          <div style={{ width: '100%', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, marginRight: 4 }}>SECTIONS:</span>
            {sectionTabs.map((sec) => {
              const isActiveSec = (question.sectionName || 'General') === sec.name;
              return (
                <button
                  key={sec.name}
                  type="button"
                  onClick={() => setCurrentIndex(sec.startIndex)}
                  className={`filter-pill ${isActiveSec ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: '0.77rem' }}
                >
                  {sec.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CBT Workspace: Full-Width Stretched Question Area + Question Palette */}
      <div
        style={{
          flex: 1,
          width: '100%',
          padding: '24px 28px',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 340px',
          gap: 24,
          alignItems: 'stretch',
        }}
      >
        {/* Left: Active Question */}
        <div className="card" style={{ padding: 30, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid rgba(226, 232, 240, 0.14)', paddingBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="badge badge-purple">{question.sectionName}</span>
              <strong style={{ color: '#f8fafc' }}>
                Question {currentIndex + 1} of {test.questions.length}
              </strong>
            </div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              <span style={{ color: '#34d399' }}>+{test.marksPerQuestion}</span> /{' '}
              <span style={{ color: '#f87171' }}>-{test.negativeMarks}</span>
            </div>
          </div>

          <h2 style={{ fontSize: '1.18rem', lineHeight: 1.55, marginBottom: 22, color: '#f8fafc' }}>{question.questionText}</h2>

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
                    borderRadius: 12,
                    border: selected ? '2px solid #7dd3fc' : '1px solid rgba(226, 232, 240, 0.2)',
                    background: selected
                      ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(148, 163, 184, 0.12))'
                      : 'rgba(15, 23, 42, 0.55)',
                    color: '#f8fafc',
                    cursor: 'pointer',
                    fontWeight: selected ? 700 : 500,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    checked={selected}
                    onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: letter }))}
                  />
                  <span style={{ color: '#f8fafc', fontSize: '0.96rem' }}>
                    <strong style={{ color: selected ? '#7dd3fc' : '#cbd5e1', marginRight: 6 }}>{letter}.</strong>
                    {text}
                  </span>
                </label>
              );
            })}
          </div>

          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid rgba(226, 232, 240, 0.14)', paddingTop: 18 }}>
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
                <Flag size={14} color="#fbbf24" />{' '}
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
        <aside className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
          <h3 style={{ marginBottom: 12, color: '#f8fafc' }}>Question Palette</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.76rem', marginBottom: 16 }}>
            <span style={{ color: '#34d399', fontWeight: 700 }}>● Answered ({answeredCount})</span>
            <span style={{ color: '#f87171', fontWeight: 700 }}>● Not Answered ({notAnsweredCount})</span>
            <span style={{ color: '#fbbf24', fontWeight: 700 }}>● Review ({reviewCount})</span>
            <span style={{ color: '#94a3b8', fontWeight: 700 }}>● Not Attended ({notAttendedCount})</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 20 }}>
            {test.questions.map((q, idx) => {
              const isAns = !!answers[q.id];
              const isRev = !!markedForReview[q.id];
              const isVis = !!visited[q.id];
              const isCur = idx === currentIndex;

              let bg = 'rgba(255, 255, 255, 0.08)'; // Not Attended / Not Visited
              let color = '#cbd5e1';
              if (isRev) {
                bg = 'rgba(245, 158, 11, 0.88)';
                color = '#0f172a';
              } else if (isAns) {
                bg = 'rgba(16, 185, 129, 0.88)';
                color = '#fff';
              } else if (isVis) {
                bg = 'rgba(239, 68, 68, 0.78)'; // Visited but Not Answered
                color = '#fff';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  title={
                    isRev
                      ? 'Marked for Review'
                      : isAns
                        ? 'Answered'
                        : isVis
                          ? 'Not Answered'
                          : 'Not Attended'
                  }
                  style={{
                    height: 38,
                    borderRadius: 10,
                    border: isCur ? '2.5px solid #7dd3fc' : '1px solid rgba(226, 232, 240, 0.2)',
                    background: bg,
                    color,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          </div>

          <button className="btn btn-emerald" style={{ width: '100%' }} onClick={handleSubmitTest} disabled={submitting}>
            Submit Mock Test
          </button>
        </aside>
      </div>
    </div>
  );
}
