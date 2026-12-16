import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import api from './services/api';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import HomePage from './pages/HomePage';
import CourseDetailPage from './pages/CourseDetailPage';
import CoursePlayerPage from './pages/CoursePlayerPage';
import QuizPage from './pages/QuizPage';
import MockTestsPage from './pages/MockTestsPage';
import MockTestRunnerPage from './pages/MockTestRunnerPage';
import MyLearningPage from './pages/MyLearningPage';
import CertificatesPage from './pages/CertificatesPage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';
import InstructorStudioPage from './pages/InstructorStudioPage';
import AuthPage from './pages/AuthPage';
import CheckoutPage from './pages/CheckoutPage';

function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 1024) {
      setSidebarOpen((o) => !o);
    } else {
      setSidebarCollapsed((c) => !c);
    }
  };

  // Track which sections actually have content so user menus only show non-empty sections
  const [availability, setAvailability] = useState({
    hasCourses: false,
    hasMocks: false,
    hasMyCourses: false,
    hasCertificates: false,
  });

  useEffect(() => {
    let active = true;
    const reqs = [
      api.get('/courses').catch(() => ({ data: [] })),
      api.get('/mocktests').catch(() => ({ data: [] })),
    ];
    if (user && user.role !== 'Admin') {
      reqs.push(api.get('/learning/my-courses').catch(() => ({ data: [] })));
      reqs.push(api.get('/learning/certificates/my').catch(() => ({ data: [] })));
    }
    Promise.all(reqs).then(([coursesRes, mocksRes, myRes, certRes]) => {
      if (!active) return;
      setAvailability({
        hasCourses: (coursesRes?.data?.length || 0) > 0,
        hasMocks: (mocksRes?.data?.length || 0) > 0,
        hasMyCourses: (myRes?.data?.length || 0) > 0,
        hasCertificates: (certRes?.data?.length || 0) > 0,
      });
    });
    return () => {
      active = false;
    };
  }, [user, location.pathname]);

  // True Full-Screen Exam Mode for both Certification Exams and Mock Tests
  const isExamMode =
    location.pathname.startsWith('/quiz/') ||
    (location.pathname.startsWith('/mock-tests/') && location.pathname.endsWith('/attempt'));

  if (isExamMode) {
    return (
      <div style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
        <Routes>
          <Route path="/quiz/:courseId" element={<QuizPage />} />
          <Route path="/mock-tests/:id/attempt" element={<MockTestRunnerPage />} />
        </Routes>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 1 }}>
      <Navbar
        onToggleSidebar={handleToggleSidebar}
        sidebarCollapsed={sidebarCollapsed}
        availability={availability}
      />

      <div className={user ? `app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}` : 'app-shell-guest'}>
        {user && (
          <Sidebar
            open={sidebarOpen}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            onClose={() => setSidebarOpen(false)}
            availability={availability}
          />
        )}
        <div className="app-content">
          <main style={{ flex: 1 }}>
            <Routes>
              <Route
                path="/"
                element={
                  user?.role === 'Admin' ? (
                    <InstructorStudioPage />
                  ) : user ? (
                    <MyLearningPage />
                  ) : (
                    <HomePage />
                  )
                }
              />
              <Route path="/explore" element={<HomePage />} />
              <Route path="/courses/:id" element={<CourseDetailPage />} />
              <Route path="/learn/:id" element={<CoursePlayerPage />} />
              <Route path="/quiz/:courseId" element={<QuizPage />} />
              <Route path="/mock-tests" element={<MockTestsPage />} />
              <Route path="/mock-tests/:id/attempt" element={<MockTestRunnerPage />} />
              <Route path="/my-learning" element={<MyLearningPage />} />
              <Route path="/certificates" element={<CertificatesPage />} />
              <Route path="/verify" element={<VerifyCertificatePage />} />
              <Route path="/verify/:code" element={<VerifyCertificatePage />} />
              <Route path="/admin" element={<InstructorStudioPage />} />
              <Route path="/instructor" element={<InstructorStudioPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/checkout/:itemType/:itemId" element={<CheckoutPage />} />
            </Routes>
          </main>

          {!location.pathname.startsWith('/learn/') && (
            <footer className="footer">
              <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                <strong style={{ color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <img src="/logo.jpg" alt="Gyanodaya Learning" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} />
                  Gyanodaya Learning
                </strong>
                <div style={{ display: 'flex', gap: 20, fontSize: '0.86rem' }}>
                  <Link to="/">Home</Link>
                  {availability.hasMocks && <Link to="/mock-tests">Mock Tests</Link>}
                  <Link to="/verify">Verify Cert</Link>
                </div>
              </div>
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="liquid-bg" aria-hidden="true">
          <div className="liquid-orb orb-1" />
          <div className="liquid-orb orb-2" />
          <div className="liquid-orb orb-3" />
        </div>
        <AppLayout />
      </BrowserRouter>
    </AuthProvider>
  );
}
