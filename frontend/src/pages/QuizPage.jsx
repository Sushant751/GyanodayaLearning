import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Award,
  CheckCircle2,
  XCircle,
  Sparkles,
  Clock,
  Flag,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Minimize2,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function QuizPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [quiz, setQuiz] = useState(null);
  const [lockMessage, setLockMessage] = useState('');
  const [started, setStarted] = useState(false);
  const [agreedInstructions, setAgreedInstructions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    api
      .get(`/learning/quizzes/course/${courseId}`)
      .then((res) => {
        setQuiz(res.data);
        const durationSecs = Math.max(5, res.data.durationMinutes || 30) * 60;
        setSecondsLeft(durationSecs);
      })
      .catch((err) => {
        setQuiz(null);
        setLockMessage(
          err.response?.data?.message || 'No certification exam available yet for this course.'
        );
      })
      .finally(() => setLoading(false));
  }, [courseId, user]);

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

  useEffect(() => {
    if (!started || !quiz || result || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, quiz, result, secondsLeft > 0]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if browser blocks
    }
  };

  const handleStartFullScreenExam = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // proceed even if browser denies fullscreen
    }
    setStarted(true);
  };

  const handleSubmitExam = async () => {
    if (!quiz || submitting || result) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/learning/quizzes/${quiz.id}/submit`, { answers });
      setResult(data);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      if (data.passed) {
        confetti({ particleCount: 130, spread: 75, origin: { y: 0.6 } });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Exam submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#cbd5e1' }}>
        Preparing Certification Exam Environment...
      </div>
    );
  }

  if (!quiz) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ padding: 36, maxWidth: 520, textAlign: 'center' }}>
          <h2 style={{ marginBottom: 10 }}>Certification Exam Locked</h2>
          <p style={{ color: '#cbd5e1', marginBottom: 22 }}>{lockMessage}</p>
          <Link to={`/learn/${courseId}`} className="btn btn-primary">
            Back to Course Player
          </Link>
        </div>
      </div>
    );
  }

  // Full-Screen Pre-Exam Instructions Gate
  if (!started && !result) {
    const customLines = (quiz.instructions || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const instructionItems =
      customLines.length > 0
        ? customLines
        : [
            `Total Questions: ${quiz.questions.length} | Duration: ${quiz.durationMinutes || Math.round(secondsLeft / 60)} minutes.`,
            `Marking Scheme: +${quiz.marksPerQuestion ?? 2} marks for each correct answer and -${quiz.negativeMarks ?? 0.5} marks for each wrong answer.`,
            `Minimum Passing Score: ${quiz.passingScorePercent}% to earn your official verifiable certificate.`,
            'The countdown timer runs continuously and automatically submits the exam when time expires.',
            'Do not refresh the page or exit full-screen mode while attempting the exam.',
          ];

    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ padding: 34, maxWidth: 720, width: '100%' }}>
          <span className="badge badge-bestseller" style={{ marginBottom: 12 }}>
            <ShieldCheck size={13} /> Proctored Full-Screen Certification Exam
          </span>
          <h1 style={{ fontSize: '1.7rem', marginBottom: 8 }}>{quiz.title}</h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: 18 }}>
            Please read all exam instructions carefully before starting.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10, marginBottom: 20 }}>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Questions</div>
              <strong style={{ fontSize: '1.15rem' }}>{quiz.questions.length}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Duration</div>
              <strong style={{ fontSize: '1.15rem' }}>{quiz.durationMinutes || Math.round(secondsLeft / 60)} Mins</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Marks / Qn</div>
              <strong style={{ fontSize: '1.15rem', color: '#34d399' }}>+{quiz.marksPerQuestion ?? 2}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Negative</div>
              <strong style={{ fontSize: '1.15rem', color: '#f87171' }}>-{quiz.negativeMarks ?? 0.5}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Passing</div>
              <strong style={{ fontSize: '1.15rem', color: '#38bdf8' }}>{quiz.passingScorePercent}%</strong>
            </div>
          </div>

          {/* Exam Instructions List */}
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
              onClick={handleStartFullScreenExam}
            >
              <Maximize2 size={17} /> Start Exam in Full Screen
            </button>
            <Link to={`/learn/${courseId}`} className="btn btn-outline btn-lg">
              Cancel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Post-Submission Result Screen
  if (result) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ padding: 36, maxWidth: 600, width: '100%', textAlign: 'center' }}>
          {result.passed ? (
            <CheckCircle2 size={64} color="#34d399" style={{ marginBottom: 12 }} />
          ) : (
            <XCircle size={64} color="#f87171" style={{ marginBottom: 12 }} />
          )}

          <h1 style={{ fontSize: '1.8rem', marginBottom: 8 }}>
            {result.passed ? 'Congratulations! You Passed!' : 'Exam Not Passed — Try Again'}
          </h1>
          <p style={{ fontSize: '1.02rem', color: '#e2e8f0', marginBottom: 14 }}>
            Net Marks: <strong>{result.marksObtained} / {result.maxMarks}</strong> ({result.scorePercent}%)
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 18 }}>
            <div style={{ background: 'rgba(16,185,129,0.16)', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: '0.74rem', color: '#6ee7b7' }}>Correct (+{result.marksPerQuestion})</div>
              <strong style={{ fontSize: '1.15rem', color: '#34d399' }}>{result.correctCount}</strong>
            </div>
            <div style={{ background: 'rgba(239,68,68,0.16)', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: '0.74rem', color: '#fca5a5' }}>Wrong (-{result.negativeMarks})</div>
              <strong style={{ fontSize: '1.15rem', color: '#f87171' }}>{result.wrongCount}</strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Skipped (0)</div>
              <strong style={{ fontSize: '1.15rem' }}>{result.skippedCount}</strong>
            </div>
          </div>

          {result.passed && result.certificate ? (
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                borderRadius: 14,
                padding: 20,
                marginBottom: 20,
              }}
            >
              <Award size={32} color="#fbbf24" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 800, marginBottom: 4 }}>Official Certificate Issued!</div>
              <div style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 14 }}>
                Verification Code: <code>{result.certificate.certificateCode}</code>
              </div>
              <Link to="/certificates" className="btn btn-gold">
                <Sparkles size={16} /> View &amp; Print Certificate
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                  setMarkedForReview({});
                  setCurrentIndex(0);
                  setStarted(false);
                }}
              >
                Retake Exam
              </button>
              <Link to={`/learn/${courseId}`} className="btn btn-outline">
                Back to Course
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Live Full-Screen CBT Exam Interface
  const question = quiz.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top CBT Exam Bar */}
      <div
        style={{
          background: 'rgba(9, 15, 30, 0.88)',
          backdropFilter: 'blur(20px)',
          borderBottom: '2px solid rgba(56, 189, 248, 0.5)',
          padding: '12px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-bestseller">Certification Exam</span>
          <strong style={{ fontSize: '1rem' }}>{quiz.title}</strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: secondsLeft < 120 ? 'rgba(220, 38, 38, 0.85)' : 'rgba(255, 255, 255, 0.14)',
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
          <button type="button" className="btn btn-emerald btn-sm" onClick={handleSubmitExam} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Exam'}
          </button>
        </div>
      </div>

      {/* Main CBT Workspace */}
      <div
        style={{
          flex: 1,
          padding: '24px',
          display: 'grid',
          gridTemplateColumns: '1fr 310px',
          gap: 24,
          alignItems: 'start',
          maxWidth: 1360,
          width: '100%',
          margin: '0 auto',
        }}
        className="split-landing"
      >
        {/* Active Question */}
        <div className="card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.14)', paddingBottom: 12 }}>
            <strong>
              Question {currentIndex + 1} of {quiz.questions.length}
            </strong>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.82rem', fontWeight: 700 }}>
              <span style={{ color: '#34d399' }}>+{quiz.marksPerQuestion ?? 2}</span>
              <span style={{ color: '#f87171' }}>-{quiz.negativeMarks ?? 0.5}</span>
              <span className="badge badge-purple">Pass: {quiz.passingScorePercent}%</span>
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
                    borderRadius: 12,
                    border: selected ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.2)',
                    background: selected ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.45)',
                    cursor: 'pointer',
                    fontWeight: selected ? 700 : 400,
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

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 18 }}>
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
                onClick={() => setMarkedForReview((prev) => ({ ...prev, [question.id]: !prev[question.id] }))}
              >
                <Flag size={14} color="#fbbf24" /> {markedForReview[question.id] ? 'Unmark Review' : 'Mark for Review'}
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
              {currentIndex < quiz.questions.length - 1 ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setCurrentIndex((i) => i + 1)}>
                  Save &amp; Next <ArrowRight size={15} />
                </button>
              ) : (
                <button type="button" className="btn btn-emerald btn-sm" onClick={handleSubmitExam} disabled={submitting}>
                  Finish &amp; Submit
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Question Palette */}
        <aside className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Question Palette</h3>
          <div style={{ display: 'flex', gap: 12, fontSize: '0.76rem', marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{ color: '#34d399', fontWeight: 700 }}>● Answered ({answeredCount})</span>
            <span style={{ color: '#fbbf24', fontWeight: 700 }}>
              ● Review ({Object.values(markedForReview).filter(Boolean).length})
            </span>
            <span style={{ color: '#94a3b8', fontWeight: 700 }}>
              ● Left ({quiz.questions.length - answeredCount})
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 20 }}>
            {quiz.questions.map((q, idx) => {
              const isAns = !!answers[q.id];
              const isRev = !!markedForReview[q.id];
              const isCur = idx === currentIndex;

              let bg = 'rgba(255,255,255,0.08)';
              let color = '#e2e8f0';
              if (isRev) {
                bg = 'rgba(245, 158, 11, 0.85)';
                color = '#0f172a';
              } else if (isAns) {
                bg = 'rgba(16, 185, 129, 0.85)';
                color = '#fff';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  style={{
                    height: 38,
                    borderRadius: 10,
                    border: isCur ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.2)',
                    background: bg,
                    color,
                    fontWeight: 800,
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button className="btn btn-emerald" style={{ width: '100%' }} onClick={handleSubmitExam} disabled={submitting}>
            Submit Certification Exam
          </button>
        </aside>
      </div>
    </div>
  );
}
