import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UploadCloud,
  PlusCircle,
  CheckCircle2,
  FileCheck2,
  BookOpen,
  Award,
  Users,
  Search,
  HelpCircle,
  ToggleRight,
  ToggleLeft,
  Trash2,
  FolderPlus,
  Video,
  ArrowRight,
  Sparkles,
  Pencil,
  Save,
  X,
  Layers,
  IndianRupee,
  CreditCard,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  UserCheck,
  KeyRound,
  HardDrive,
  Menu as MenuIcon,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import HrPayrollSection from '../components/HrPayrollSection';

const createEmptyLesson = () => ({
  title: '',
  videoUrl: '',
  videoFileName: '',
  uploading: false,
  uploadPct: 0,
});

const createEmptyModule = (num = 1) => ({
  title: `Module ${num}`,
  lessons: [createEmptyLesson()],
});

const createEmptyQuestion = () => ({
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
});

const createEmptyMockQ = () => ({
  sectionName: 'General',
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  explanation: '',
});

export default function InstructorStudioPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'dashboard';
  const setActiveTab = (tab) => setSearchParams({ tab });

  const [stats, setStats] = useState(null);
  const [courses, setCourses] = useState([]);
  const [mockTests, setMockTests] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');

  // Sub-views inside Certification / Completion / Free Courses / Mock Tests
  const [certSubTab, setCertSubTab] = useState('view'); // 'view' | 'add' | 'questions'
  const [compSubTab, setCompSubTab] = useState('view'); // 'view' | 'add'
  const [freeSubTab, setFreeSubTab] = useState('view'); // 'view' | 'add'
  const [mockSubTab, setMockSubTab] = useState('view'); // 'view' | 'add'

  // Course Search, Edit & Module/Lesson Manager
  const [courseListSearch, setCourseListSearch] = useState('');
  const [editingCourse, setEditingCourse] = useState(null);
  const [managingCourseDetail, setManagingCourseDetail] = useState(null); // { course, sections }
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState('');
  const [editingLesson, setEditingLesson] = useState(null);
  const [addingLessonSecId, setAddingLessonSecId] = useState(null);
  const [newLessonForm, setNewLessonForm] = useState(createEmptyLesson());

  // Add Course Wizard State
  const [courseForm, setCourseForm] = useState({
    title: '',
    subtitle: '',
    category: '',
    price: 999,
    description: '',
    whatYouWillLearn: '',
    examInstructions: '',
  });
  const [modules, setModules] = useState([createEmptyModule(1)]);
  const [savingCourse, setSavingCourse] = useState(false);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState([]);

  // Certification Exam Questions Manager (Settings + View, Edit, Delete, Add)
  const [courseSearchText, setCourseSearchText] = useState('');
  const [pickedCourseForQuestions, setPickedCourseForQuestions] = useState(null);
  const [certExamSettings, setCertExamSettings] = useState({
    title: 'Final Certification Exam',
    durationMinutes: 30,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    passingScorePercent: 70,
    instructions: '',
  });
  const [existingCertQuestions, setExistingCertQuestions] = useState([]);
  const [editingCertQuestion, setEditingCertQuestion] = useState(null);
  const [questionStageOpen, setQuestionStageOpen] = useState(false);
  const [questionsList, setQuestionsList] = useState([createEmptyQuestion()]);
  const [savingQuestions, setSavingQuestions] = useState(false);

  // Mock Tests Exam-wise Manager + Edit Mock + Edit/Delete/Add Questions
  const [selectedExamFilter, setSelectedExamFilter] = useState('All');
  const [mockListSearch, setMockListSearch] = useState('');
  const [editingMock, setEditingMock] = useState(null);
  const [managingMockDetail, setManagingMockDetail] = useState(null); // full mock test with questions
  const [editingMockQuestion, setEditingMockQuestion] = useState(null);
  const [newMockQuestions, setNewMockQuestions] = useState([createEmptyMockQ()]);

  const [mockForm, setMockForm] = useState({
    title: '',
    examCategory: '',
    description: 'Timed CBT mock test with negative marking and explanations.',
    difficulty: 'Moderate',
    durationMinutes: 25,
    marksPerQuestion: 2.0,
    negativeMarks: 0.5,
    price: 99,
    isFree: false,
    instructions: '',
  });

  // Razorpay Payment Settings (Admin Editable)
  const [razorpayForm, setRazorpayForm] = useState({
    apiBaseUrl: 'https://api.razorpay.com/v1',
    checkoutScriptUrl: 'https://checkout.razorpay.com/v1/checkout.js',
    keyId: '',
    keySecret: '',
    currency: 'INR',
    isEnabled: true,
  });
  const [showSecret, setShowSecret] = useState(false);
  const [savingRazorpay, setSavingRazorpay] = useState(false);

  // Video Storage Settings (Admin Editable)
  const [storageForm, setStorageForm] = useState({
    provider: 'LocalDisk',
    localRootPath: 'App_Data/Videos',
    endpointUrl: '',
    bucketOrLibraryId: '',
    region: '',
    accessKey: '',
    secretKey: '',
    cdnBaseUrl: '',
    maxUploadSizeMb: 500,
    allowedExtensions: '.mp4,.webm,.mov,.m4v',
    isActive: true,
  });
  const [storageStats, setStorageStats] = useState(null);
  const [showStorageSecret, setShowStorageSecret] = useState(false);
  const [savingStorage, setSavingStorage] = useState(false);
  const [testingStorage, setTestingStorage] = useState(false);

  // RBAC: Roles, Menus, Role Access, User Access
  const [rolesList, setRolesList] = useState([]);
  const [allUsersList, setAllUsersList] = useState([]);
  const [allMenusFlat, setAllMenusFlat] = useState([]);
  const [allMenusTree, setAllMenusTree] = useState([]);
  const [newRoleForm, setNewRoleForm] = useState({ name: '', description: '' });
  const [newMenuForm, setNewMenuForm] = useState({
    title: '',
    path: '',
    icon: 'Circle',
    parentId: '',
    sortOrder: 1,
  });
  const [selectedRoleForAccess, setSelectedRoleForAccess] = useState('Admin');
  const [roleCheckedMenuIds, setRoleCheckedMenuIds] = useState([]);
  const [selectedUserIdForAccess, setSelectedUserIdForAccess] = useState('');
  const [userCheckedMenuIds, setUserCheckedMenuIds] = useState([]);

  // Students & Access
  const [studentSearch, setStudentSearch] = useState('');
  const [accessSearch, setAccessSearch] = useState('');
  const [newUserForm, setNewUserForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'Admin',
  });
  const [cashForm, setCashForm] = useState({
    fullName: '',
    email: '',
    password: '',
    courseId: '',
    amountPaid: '',
  });

  const freeCourses = courses.filter((c) => Number(c.price) === 0);
  const certCourses = courses.filter((c) => c.contentType === 'CourseWithCertification' && Number(c.price) > 0);
  const compCourses = courses.filter((c) => c.contentType !== 'CourseWithCertification' && Number(c.price) > 0);

  const notify = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const loadAll = async () => {
    try {
      const [statsRes, coursesRes, mocksRes, studentsRes, enrollRes, payRes, storageRes, rolesRes, menusRes, usersRes] = await Promise.all([
        api.get('/subscriptions/admin/stats'),
        api.get('/courses'),
        api.get('/mocktests'),
        api.get('/subscriptions/admin/students'),
        api.get('/subscriptions/admin/enrollments'),
        api.get('/payments/settings/admin').catch(() => ({ data: null })),
        api.get('/storage-settings/admin').catch(() => ({ data: null })),
        api.get('/access/roles').catch(() => ({ data: [] })),
        api.get('/access/menus').catch(() => ({ data: { flat: [], tree: [] } })),
        api.get('/access/users').catch(() => ({ data: [] })),
      ]);
      setStats(statsRes.data);
      setCourses(coursesRes.data);
      setMockTests(mocksRes.data);
      setStudents(studentsRes.data);
      setEnrollments(enrollRes.data);
      setRolesList(rolesRes.data || []);
      setAllMenusFlat(menusRes.data?.flat || []);
      setAllMenusTree(menusRes.data?.tree || []);
      setAllUsersList(usersRes.data || []);
      if (usersRes.data?.length > 0 && !selectedUserIdForAccess) {
        setSelectedUserIdForAccess(String(usersRes.data[0].id));
      }
      if (payRes.data) {
        setRazorpayForm({
          apiBaseUrl: payRes.data.apiBaseUrl || 'https://api.razorpay.com/v1',
          checkoutScriptUrl: payRes.data.checkoutScriptUrl || 'https://checkout.razorpay.com/v1/checkout.js',
          keyId: payRes.data.keyId || '',
          keySecret: payRes.data.keySecret || '',
          currency: payRes.data.currency || 'INR',
          isEnabled: Boolean(payRes.data.isEnabled),
        });
      }
      if (storageRes.data?.settings) {
        const s = storageRes.data.settings;
        setStorageForm({
          provider: s.provider || 'LocalDisk',
          localRootPath: s.localRootPath || 'App_Data/Videos',
          endpointUrl: s.endpointUrl || '',
          bucketOrLibraryId: s.bucketOrLibraryId || '',
          region: s.region || '',
          accessKey: s.accessKey || '',
          secretKey: s.secretKey || '',
          cdnBaseUrl: s.cdnBaseUrl || '',
          maxUploadSizeMb: s.maxUploadSizeMb || 500,
          allowedExtensions: s.allowedExtensions || '.mp4,.webm,.mov,.m4v',
          isActive: Boolean(s.isActive),
        });
        setStorageStats(storageRes.data.stats || null);
      }

      if (coursesRes.data.length > 0 && !cashForm.courseId) {
        setCashForm((prev) => ({
          ...prev,
          courseId: String(coursesRes.data[0].id),
          amountPaid: String(coursesRes.data[0].price),
        }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    loadAll();
  }, [user]);

  // --- Manage Modules & Lessons inside an Existing Course ---
  const openCourseCurriculum = async (courseId) => {
    const { data } = await api.get(`/courses/${courseId}`);
    setManagingCourseDetail(data);
    setEditingCourse(null);
    setEditingSectionId(null);
    setEditingLesson(null);
    setAddingLessonSecId(null);
  };

  const handleSaveCourseEdit = async (e) => {
    e.preventDefault();
    if (!editingCourse) return;
    const normalizedOutcomes = (editingCourse.whatYouWillLearnText ?? editingCourse.whatYouWillLearn ?? '')
      .split(/\r?\n|\|/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join('|');
    await api.put(`/courses/${editingCourse.id}`, {
      title: editingCourse.title,
      subtitle: editingCourse.subtitle || `${editingCourse.category} Course`,
      description: editingCourse.description,
      category: editingCourse.category,
      contentType: editingCourse.contentType,
      price: Number(editingCourse.price || 0),
      whatYouWillLearn: normalizedOutcomes || null,
    });
    notify(`Updated "${editingCourse.title}"!`);
    setEditingCourse(null);
    await loadAll();
  };

  const handleDeleteCourse = async (course) => {
    if (!window.confirm(`Delete "${course.title}" and all its modules/lessons?`)) return;
    await api.delete(`/courses/${course.id}`);
    notify(`Deleted "${course.title}".`);
    if (managingCourseDetail?.course?.id === course.id) setManagingCourseDetail(null);
    await loadAll();
  };

  const handleToggleCourseFree = async (course) => {
    const isCurrentlyFree = Number(course.price) === 0;
    let nextPrice = 0;
    if (isCurrentlyFree) {
      const entered = window.prompt(`Enter paid price (₹) for "${course.title}":`, '999');
      if (entered === null) return;
      nextPrice = Number(entered);
      if (Number.isNaN(nextPrice) || nextPrice <= 0) {
        notify('Please enter a valid price greater than 0.');
        return;
      }
    } else {
      if (!window.confirm(`Make "${course.title}" FREE (₹0) for all students?`)) return;
      nextPrice = 0;
    }
    await api.put(`/courses/${course.id}`, {
      title: course.title,
      subtitle: course.subtitle || `${course.category} Course`,
      description: course.description,
      category: course.category,
      contentType: course.contentType,
      price: nextPrice,
      whatYouWillLearn: course.whatYouWillLearn || null,
    });
    notify(
      nextPrice === 0
        ? `"${course.title}" is now FREE (₹0)!`
        : `"${course.title}" is now Paid (₹${nextPrice.toLocaleString('en-IN')})!`
    );
    await loadAll();
  };

  const handleAddSectionToCourse = async (e) => {
    e.preventDefault();
    if (!managingCourseDetail || !newModuleTitle.trim()) return;
    await api.post(`/courses/${managingCourseDetail.course.id}/sections`, {
      title: newModuleTitle.trim(),
      sortOrder: (managingCourseDetail.sections?.length || 0) + 1,
    });
    setNewModuleTitle('');
    notify('Module added!');
    await openCourseCurriculum(managingCourseDetail.course.id);
    await loadAll();
  };

  const handleSaveSectionRename = async (secId) => {
    if (!editingSectionTitle.trim()) return;
    await api.put(`/courses/sections/${secId}`, { title: editingSectionTitle.trim() });
    setEditingSectionId(null);
    notify('Module updated!');
    await openCourseCurriculum(managingCourseDetail.course.id);
  };

  const handleDeleteSection = async (secId) => {
    if (!window.confirm('Delete this module and all its lessons?')) return;
    await api.delete(`/courses/sections/${secId}`);
    notify('Module deleted.');
    await openCourseCurriculum(managingCourseDetail.course.id);
    await loadAll();
  };

  const handleUploadSingleVideo = async (file, onDone, onProgress) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    if (onProgress) onProgress(true, 0);
    try {
      const { data } = await api.post('/videos/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total && onProgress) {
            onProgress(true, Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      onDone(data);
      notify(`Uploaded "${file.name}"!`);
    } catch {
      notify('Video upload failed.');
    } finally {
      if (onProgress) onProgress(false, 100);
    }
  };

  const handleAddLessonToExistingSection = async (e, secId) => {
    e.preventDefault();
    if (!newLessonForm.title.trim()) return;
    await api.post(`/courses/sections/${secId}/lessons`, {
      title: newLessonForm.title.trim(),
      description: '',
      videoStorageType: newLessonForm.videoUrl?.startsWith('r2://')
        ? 'CloudflareR2'
        : newLessonForm.videoUrl?.startsWith('http')
          ? 'External'
          : 'Local',
      videoFileName: newLessonForm.videoFileName || null,
      videoUrl:
        newLessonForm.videoUrl ||
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      durationSeconds: 600,
      isFreePreview: false,
      sortOrder: 1,
    });
    setNewLessonForm(createEmptyLesson());
    setAddingLessonSecId(null);
    notify('Lesson added!');
    await openCourseCurriculum(managingCourseDetail.course.id);
    await loadAll();
  };

  const handleSaveLessonEdit = async (e) => {
    e.preventDefault();
    if (!editingLesson || editingLesson.uploading) return;
    await api.put(`/courses/lessons/${editingLesson.id}`, {
      title: editingLesson.title,
      description: editingLesson.description || '',
      videoUrl: editingLesson.videoUrl || '',
      videoFileName: editingLesson.videoFileName || null,
      videoStorageType: editingLesson.videoUrl?.startsWith('r2://')
        ? 'CloudflareR2'
        : editingLesson.videoFileName
          ? 'Local'
          : editingLesson.videoStorageType || null,
      durationSeconds: Number(editingLesson.durationSeconds || 600),
    });
    setEditingLesson(null);
    notify('Lesson updated!');
    await openCourseCurriculum(managingCourseDetail.course.id);
  };

  const handleDeleteLesson = async (lessonId) => {
    if (!window.confirm('Delete this lesson?')) return;
    await api.delete(`/courses/lessons/${lessonId}`);
    notify('Lesson deleted.');
    await openCourseCurriculum(managingCourseDetail.course.id);
    await loadAll();
  };

  // --- Wizard: Create Course + Modules + Lessons ---
  const handleWizardVideoUpload = async (mIdx, lIdx, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setModules((prev) =>
      prev.map((m, i) =>
        i === mIdx
          ? { ...m, lessons: m.lessons.map((l, j) => (j === lIdx ? { ...l, uploading: true, uploadPct: 0 } : l)) }
          : m
      )
    );
    try {
      const { data } = await api.post('/videos/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            const pct = Math.round((evt.loaded * 100) / evt.total);
            setModules((prev) =>
              prev.map((m, i) =>
                i === mIdx
                  ? { ...m, lessons: m.lessons.map((l, j) => (j === lIdx ? { ...l, uploadPct: pct } : l)) }
                  : m
              )
            );
          }
        },
      });
      setModules((prev) =>
        prev.map((m, i) =>
          i === mIdx
            ? {
                ...m,
                lessons: m.lessons.map((l, j) =>
                  j === lIdx ? { ...l, videoUrl: data.streamUrl, videoFileName: data.fileName, uploading: false } : l
                ),
              }
            : m
        )
      );
      notify(`Uploaded "${file.name}"!`);
    } catch {
      notify('Video upload failed.');
    }
  };

  const handleSubmitFullCourse = async (e, contentType) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return;
    const isFreeCourse = contentType === 'FreeCourse';
    const actualContentType = isFreeCourse ? 'OnlyCourse' : contentType;
    const finalPrice = isFreeCourse ? 0 : Number(courseForm.price || 0);
    const parsedOutcomes = (courseForm.whatYouWillLearn || '')
      .split(/\r?\n|\|/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join('|');
    setSavingCourse(true);
    try {
      const { data: createdCourse } = await api.post('/courses', {
        title: courseForm.title.trim(),
        subtitle:
          courseForm.subtitle.trim() ||
          `${courseForm.category.trim() || 'General'} ${isFreeCourse ? 'Free Course' : 'Course'}`,
        description: courseForm.description.trim() || 'Structured video lectures and practice walkthroughs.',
        category: courseForm.category.trim() || 'General',
        level: 'All Levels',
        language: 'Hindi + English',
        price: finalPrice,
        originalPrice: finalPrice,
        contentType: actualContentType,
        whatYouWillLearn:
          parsedOutcomes ||
          (actualContentType === 'CourseWithCertification'
            ? 'Complete syllabus|HD video lectures|Certification exam & verifiable certificate'
            : isFreeCourse
              ? '100% Free access|HD video lectures|Structured modules & lessons'
              : 'Complete syllabus|HD video lectures|Completion Certificate on 100% completion'),
      });

      for (let mIdx = 0; mIdx < modules.length; mIdx++) {
        const mod = modules[mIdx];
        if (!mod.title.trim()) continue;
        const { data: createdSec } = await api.post(`/courses/${createdCourse.id}/sections`, {
          title: mod.title.trim(),
          sortOrder: mIdx + 1,
        });
        for (let lIdx = 0; lIdx < mod.lessons.length; lIdx++) {
          const les = mod.lessons[lIdx];
          if (!les.title.trim()) continue;
          await api.post(`/courses/sections/${createdSec.id}/lessons`, {
            title: les.title.trim(),
            description: '',
            videoStorageType: les.videoUrl?.startsWith('r2://')
              ? 'CloudflareR2'
              : les.videoUrl?.startsWith('http')
                ? 'External'
                : 'Local',
            videoFileName: les.videoFileName || null,
            videoUrl:
              les.videoUrl ||
              'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
            durationSeconds: 600,
            isFreePreview: lIdx === 0,
            sortOrder: lIdx + 1,
          });
        }
      }

      if (contentType === 'CourseWithCertification' && courseForm.examInstructions.trim()) {
        await api.put(`/learning/quizzes/course/${createdCourse.id}/settings`, {
          title: `${createdCourse.title} — Final Certification Exam`,
          durationMinutes: 30,
          marksPerQuestion: 2,
          negativeMarks: 0.5,
          passingScorePercent: 70,
          instructions: courseForm.examInstructions.trim(),
        });
      }

      setRecentlyAddedIds((prev) => [createdCourse.id, ...prev.filter((id) => id !== createdCourse.id)]);
      setCourseForm({ ...courseForm, title: '', subtitle: '', description: '', whatYouWillLearn: '', examInstructions: '' });
      setModules([createEmptyModule(1)]);
      await loadAll();

      if (contentType === 'CourseWithCertification') {
        setPickedCourseForQuestions(createdCourse);
        setCourseSearchText(createdCourse.title);
        setCertSubTab('questions');
        notify(`Saved "${createdCourse.title}"! Now add Certification Exam Questions.`);
      } else if (contentType === 'FreeCourse') {
        setFreeSubTab('view');
        notify(`Saved Free Course "${createdCourse.title}" (₹0)!`);
      } else {
        setCompSubTab('view');
        notify(`Saved Completion Course "${createdCourse.title}"!`);
      }
    } finally {
      setSavingCourse(false);
    }
  };

  // --- Certification Exam Settings + Questions Load / Edit / Delete / Submit ---
  const loadCertQuestionsForCourse = async (courseObj) => {
    setPickedCourseForQuestions(courseObj);
    setCourseSearchText(courseObj.title);
    setEditingCertQuestion(null);
    const { data } = await api.get(`/learning/quizzes/course/${courseObj.id}/admin`);
    setCertExamSettings({
      title: data.title || 'Final Certification Exam',
      durationMinutes: data.durationMinutes ?? 30,
      marksPerQuestion: data.marksPerQuestion ?? 2,
      negativeMarks: data.negativeMarks ?? 0.5,
      passingScorePercent: data.passingScorePercent ?? 70,
      instructions: data.instructions || '',
    });
    setExistingCertQuestions(data.questions || []);
    setQuestionStageOpen(true);
  };

  const handleSaveCertExamSettings = async (e) => {
    e.preventDefault();
    if (!pickedCourseForQuestions) return;
    const { data } = await api.put(`/learning/quizzes/course/${pickedCourseForQuestions.id}/settings`, {
      title: certExamSettings.title,
      durationMinutes: Number(certExamSettings.durationMinutes),
      marksPerQuestion: Number(certExamSettings.marksPerQuestion),
      negativeMarks: Number(certExamSettings.negativeMarks),
      passingScorePercent: Number(certExamSettings.passingScorePercent),
      instructions: certExamSettings.instructions || '',
    });
    notify(data.message || 'Exam settings saved!');
  };

  const handleSaveCertQuestionEdit = async (e) => {
    e.preventDefault();
    if (!editingCertQuestion) return;
    await api.put(`/learning/quizzes/questions/${editingCertQuestion.id}`, {
      questionText: editingCertQuestion.questionText,
      optionA: editingCertQuestion.optionA,
      optionB: editingCertQuestion.optionB,
      optionC: editingCertQuestion.optionC,
      optionD: editingCertQuestion.optionD,
      correctOption: editingCertQuestion.correctOption,
    });
    setEditingCertQuestion(null);
    notify('Certification exam question updated!');
    if (pickedCourseForQuestions) await loadCertQuestionsForCourse(pickedCourseForQuestions);
  };

  const handleDeleteCertQuestion = async (questionId) => {
    if (!window.confirm('Delete this certification exam question?')) return;
    await api.delete(`/learning/quizzes/questions/${questionId}`);
    notify('Certification exam question deleted.');
    if (pickedCourseForQuestions) await loadCertQuestionsForCourse(pickedCourseForQuestions);
  };

  const handleSubmitAllQuestions = async (e) => {
    e.preventDefault();
    if (!pickedCourseForQuestions) return;
    setSavingQuestions(true);
    try {
      let saved = 0;
      for (const q of questionsList) {
        if (!q.questionText.trim()) continue;
        await api.post(`/learning/quizzes/course/${pickedCourseForQuestions.id}/questions`, q);
        saved++;
      }
      notify(`Saved ${saved} exam question(s) to "${pickedCourseForQuestions.title}"!`);
      setQuestionsList([createEmptyQuestion()]);
      await loadCertQuestionsForCourse(pickedCourseForQuestions);
    } finally {
      setSavingQuestions(false);
    }
  };

  // --- Mock Test CRUD + Exam-wise Question CRUD ---
  const openMockManager = async (mockId) => {
    const { data } = await api.get(`/mocktests/${mockId}/admin`);
    setManagingMockDetail(data);
    setEditingMock(null);
    setEditingMockQuestion(null);
    setNewMockQuestions([createEmptyMockQ()]);
  };

  const handleCreateMockTest = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/mocktests', {
      ...mockForm,
      examCategory: mockForm.examCategory.trim() || 'General',
      durationMinutes: Number(mockForm.durationMinutes),
      marksPerQuestion: Number(mockForm.marksPerQuestion),
      negativeMarks: Number(mockForm.negativeMarks),
      price: mockForm.isFree ? 0 : Number(mockForm.price),
      instructions: mockForm.instructions || '',
    });
    notify(`Created Mock Test "${data.title}"!`);
    setMockForm({ ...mockForm, title: '', instructions: '' });
    await loadAll();
    setMockSubTab('view');
    await openMockManager(data.id);
  };

  const handleSaveMockEdit = async (e) => {
    e.preventDefault();
    if (!editingMock) return;
    await api.put(`/mocktests/${editingMock.id}`, {
      title: editingMock.title,
      examCategory: editingMock.examCategory,
      description: editingMock.description || 'Timed CBT mock test.',
      difficulty: editingMock.difficulty || 'Moderate',
      durationMinutes: Number(editingMock.durationMinutes),
      marksPerQuestion: Number(editingMock.marksPerQuestion),
      negativeMarks: Number(editingMock.negativeMarks),
      price: editingMock.isFree ? 0 : Number(editingMock.price),
      isFree: Boolean(editingMock.isFree),
      instructions: editingMock.instructions || '',
    });
    notify(`Updated "${editingMock.title}"!`);
    setEditingMock(null);
    await loadAll();
  };

  const handleDeleteMockTest = async (test) => {
    if (!window.confirm(`Delete mock test "${test.title}" and all its questions?`)) return;
    await api.delete(`/mocktests/${test.id}`);
    notify(`Deleted "${test.title}".`);
    if (managingMockDetail?.id === test.id) setManagingMockDetail(null);
    await loadAll();
  };

  const handleSaveMockQuestionEdit = async (e) => {
    e.preventDefault();
    if (!editingMockQuestion) return;
    await api.put(`/mocktests/questions/${editingMockQuestion.id}`, {
      sectionName: editingMockQuestion.sectionName || 'General',
      questionText: editingMockQuestion.questionText,
      optionA: editingMockQuestion.optionA,
      optionB: editingMockQuestion.optionB,
      optionC: editingMockQuestion.optionC,
      optionD: editingMockQuestion.optionD,
      correctOption: editingMockQuestion.correctOption,
      explanation: editingMockQuestion.explanation || '',
    });
    setEditingMockQuestion(null);
    notify('Question updated!');
    await openMockManager(managingMockDetail.id);
  };

  const handleDeleteMockQuestion = async (qId) => {
    if (!window.confirm('Delete this question?')) return;
    await api.delete(`/mocktests/questions/${qId}`);
    notify('Question deleted.');
    await openMockManager(managingMockDetail.id);
    await loadAll();
  };

  const handleAddNewMockQuestions = async (e) => {
    e.preventDefault();
    if (!managingMockDetail) return;
    let count = 0;
    for (const q of newMockQuestions) {
      if (!q.questionText.trim()) continue;
      await api.post(`/mocktests/${managingMockDetail.id}/questions`, q);
      count++;
    }
    notify(`Added ${count} new question(s)!`);
    setNewMockQuestions([createEmptyMockQ()]);
    await openMockManager(managingMockDetail.id);
    await loadAll();
  };

  const handleSaveRazorpay = async (e) => {
    e.preventDefault();
    setSavingRazorpay(true);
    try {
      const { data } = await api.put('/payments/settings/admin', razorpayForm);
      notify(data.message || 'Razorpay settings saved!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save Razorpay settings.');
    } finally {
      setSavingRazorpay(false);
    }
  };

  const handleSaveStorageSettings = async (e) => {
    e.preventDefault();
    setSavingStorage(true);
    try {
      const { data } = await api.put('/storage-settings/admin', {
        ...storageForm,
        maxUploadSizeMb: Number(storageForm.maxUploadSizeMb || 500),
      });
      notify(data.message || 'Video storage settings saved!');
      await loadAll();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save storage settings.');
    } finally {
      setSavingStorage(false);
    }
  };

  const handleTestStorageConnection = async () => {
    setTestingStorage(true);
    try {
      const { data } = await api.post('/storage-settings/admin/test', {
        ...storageForm,
        maxUploadSizeMb: Number(storageForm.maxUploadSizeMb || 500),
      });
      notify(data.message || 'Connection successful!');
    } catch (err) {
      notify(err.response?.data?.message || 'Connection test failed.');
    } finally {
      setTestingStorage(false);
    }
  };

  // Load Role Menu Access whenever selectedRoleForAccess changes
  useEffect(() => {
    if (!user || !selectedRoleForAccess) return;
    api
      .get(`/access/role-access/${encodeURIComponent(selectedRoleForAccess)}`)
      .then((res) => setRoleCheckedMenuIds(res.data?.menuIds || []))
      .catch(() => setRoleCheckedMenuIds([]));
  }, [user, selectedRoleForAccess]);

  // Load User Menu Access whenever selectedUserIdForAccess changes
  useEffect(() => {
    if (!user || !selectedUserIdForAccess) return;
    api
      .get(`/access/user-access/${selectedUserIdForAccess}`)
      .then((res) => setUserCheckedMenuIds(res.data?.menuIds || []))
      .catch(() => setUserCheckedMenuIds([]));
  }, [user, selectedUserIdForAccess]);

  const handleCreateRole = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/access/roles', newRoleForm);
      notify(data.message);
      setNewRoleForm({ name: '', description: '' });
      await loadAll();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to create role.');
    }
  };

  const handleCreateMenu = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/access/menus', {
        title: newMenuForm.title,
        path: newMenuForm.path || null,
        icon: newMenuForm.icon || 'Circle',
        parentId: newMenuForm.parentId ? Number(newMenuForm.parentId) : null,
        sortOrder: Number(newMenuForm.sortOrder || 1),
      });
      notify(data.message);
      setNewMenuForm({ title: '', path: '', icon: 'Circle', parentId: '', sortOrder: 1 });
      await loadAll();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to create menu.');
    }
  };

  const handleDeleteMenu = async (menu) => {
    if (!window.confirm(`Delete menu "${menu.title}" (and any submenus)?`)) return;
    await api.delete(`/access/menus/${menu.id}`);
    notify(`Deleted menu "${menu.title}".`);
    await loadAll();
  };

  const toggleMenuId = (list, setList, id) => {
    setList((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveRoleAccess = async () => {
    const { data } = await api.put(`/access/role-access/${encodeURIComponent(selectedRoleForAccess)}`, {
      menuIds: roleCheckedMenuIds,
    });
    notify(data.message);
  };

  const handleSaveUserAccess = async () => {
    if (!selectedUserIdForAccess) return;
    const { data } = await api.put(`/access/user-access/${selectedUserIdForAccess}`, {
      menuIds: userCheckedMenuIds,
    });
    notify(data.message);
  };

  // --- Admin Add Standalone User + Students & Course-wise Access ---
  const handleAdminCreateUser = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/admin/create-user', newUserForm);
      notify(data.message);
      setNewUserForm({ fullName: '', email: '', password: '', role: 'Admin' });
      await loadAll();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const handleCashEnroll = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/subscriptions/admin/enroll-cash', {
      fullName: cashForm.fullName,
      email: cashForm.email,
      password: cashForm.password || null,
      courseId: Number(cashForm.courseId),
      amountPaid: Number(cashForm.amountPaid || 0),
      paymentMethod: 'Cash',
    });
    notify(data.message);
    setCashForm((prev) => ({ ...prev, fullName: '', email: '', password: '' }));
    await loadAll();
  };

  const handleToggleEnrollment = async (enrollment) => {
    const nextState = !enrollment.isActive;
    const { data } = await api.put(`/subscriptions/admin/enrollments/${enrollment.enrollmentId}/status`, {
      isActive: nextState,
    });
    notify(data.message);
    setEnrollments((prev) =>
      prev.map((item) => (item.enrollmentId === enrollment.enrollmentId ? { ...item, isActive: nextState } : item))
    );
  };

  // Reusable View + Edit/Delete + Modules & Lessons Manager for a given course list
  const renderCourseListAndManager = (list, label) => {
    const filtered = list.filter(
      (c) =>
        c.title.toLowerCase().includes(courseListSearch.toLowerCase()) ||
        c.category.toLowerCase().includes(courseListSearch.toLowerCase())
    );

    return (
      <div style={{ display: 'grid', gap: 20 }}>
        {/* Inline Edit Course Panel */}
        {editingCourse && (
          <form className="card" onSubmit={handleSaveCourseEdit}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Pencil size={17} color="#38bdf8" /> Edit Course
              </h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCourse(null)}>
                <X size={14} /> Cancel
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div className="form-group">
                <label>Title</label>
                <input className="text-input" required value={editingCourse.title} onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Target Exam / Subject</label>
                <input className="text-input" required value={editingCourse.category} onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Price (₹)</label>
                <input className="text-input" type="number" min="0" value={editingCourse.price} onChange={(e) => setEditingCourse({ ...editingCourse, price: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Course Syllabus &amp; Description</label>
              <textarea className="textarea-input" rows={3} required placeholder="Describe the complete syllabus, topics covered, and course overview..." value={editingCourse.description} onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })} />
            </div>
            <div className="form-group">
              <label>What Students Will Learn After Completion (one point per line)</label>
              <textarea
                className="textarea-input"
                rows={4}
                placeholder={'Master core fundamentals\nBuild real-world exam speed & accuracy\nEarn a verifiable certificate'}
                value={
                  editingCourse.whatYouWillLearnText !== undefined
                    ? editingCourse.whatYouWillLearnText
                    : (editingCourse.whatYouWillLearn || '').split('|').join('\n')
                }
                onChange={(e) => setEditingCourse({ ...editingCourse, whatYouWillLearnText: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-emerald btn-sm">
              <Save size={14} /> Save Course
            </button>
          </form>
        )}

        {/* Modules & Lessons Manager Panel */}
        {managingCourseDetail && (
          <div className="card" style={{ borderColor: 'rgba(56,189,248,0.45)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge badge-purple" style={{ marginBottom: 4 }}>Modules &amp; Lessons Manager</span>
                <h3 style={{ fontSize: '1.12rem' }}>{managingCourseDetail.course.title}</h3>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setManagingCourseDetail(null)}>
                <X size={14} /> Close
              </button>
            </div>

            {/* Add New Module */}
            <form onSubmit={handleAddSectionToCourse} style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
              <input
                className="text-input"
                style={{ flex: 1 }}
                placeholder="New Module Title (e.g. Module 3: Revision)"
                value={newModuleTitle}
                onChange={(e) => setNewModuleTitle(e.target.value)}
                required
              />
              <button className="btn btn-primary btn-sm" type="submit">
                <FolderPlus size={14} /> + Add Module
              </button>
            </form>

            {/* Existing Modules & Lessons */}
            <div style={{ display: 'grid', gap: 14 }}>
              {(managingCourseDetail.sections || []).map((sec) => (
                <div key={sec.id} style={{ background: 'rgba(15,23,42,0.45)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    {editingSectionId === sec.id ? (
                      <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                        <input
                          className="text-input"
                          style={{ flex: 1, padding: '6px 10px' }}
                          value={editingSectionTitle}
                          onChange={(e) => setEditingSectionTitle(e.target.value)}
                        />
                        <button type="button" className="btn btn-emerald btn-sm" onClick={() => handleSaveSectionRename(sec.id)}>Save</button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingSectionId(null)}>Cancel</button>
                      </div>
                    ) : (
                      <>
                        <strong style={{ color: '#bae6fd' }}>{sec.title} ({sec.lessons.length} lessons)</strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingSectionId(sec.id);
                              setEditingSectionTitle(sec.title);
                            }}
                          >
                            <Pencil size={12} /> Rename
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setAddingLessonSecId(addingLessonSecId === sec.id ? null : sec.id);
                              setNewLessonForm(createEmptyLesson());
                            }}
                          >
                            <Video size={12} /> + Lesson
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: 'rgba(239,68,68,0.25)', color: '#fecaca' }}
                            onClick={() => handleDeleteSection(sec.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Add Lesson form inside this Module */}
                  {addingLessonSecId === sec.id && (
                    <form
                      onSubmit={(e) => handleAddLessonToExistingSection(e, sec.id)}
                      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginBottom: 10, padding: 10, background: 'rgba(255,255,255,0.06)', borderRadius: 10 }}
                    >
                      <input
                        className="text-input"
                        required
                        placeholder="New Lesson Title"
                        value={newLessonForm.title}
                        onChange={(e) => setNewLessonForm({ ...newLessonForm, title: e.target.value })}
                      />
                      <input
                        type="file"
                        accept=".mp4,.webm,.mov,.m4v,video/*"
                        onChange={(e) =>
                          handleUploadSingleVideo(e.target.files?.[0], (d) =>
                            setNewLessonForm((p) => ({ ...p, videoUrl: d.streamUrl, videoFileName: d.fileName }))
                          )
                        }
                      />
                      <button type="submit" className="btn btn-emerald btn-sm">Add</button>
                    </form>
                  )}

                  {/* Lesson Rows */}
                  <div style={{ display: 'grid', gap: 8 }}>
                    {sec.lessons.map((les) =>
                      editingLesson?.id === les.id ? (
                        <form
                          key={les.id}
                          onSubmit={handleSaveLessonEdit}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(160px, 1fr) minmax(200px, 1.2fr) auto auto',
                            gap: 8,
                            alignItems: 'center',
                            padding: 10,
                            background: 'rgba(56,189,248,0.1)',
                            border: '1px solid rgba(56,189,248,0.32)',
                            borderRadius: 10,
                          }}
                        >
                          <input
                            className="text-input"
                            required
                            placeholder="Lesson Title"
                            value={editingLesson.title}
                            onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                          />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <label
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                cursor: 'pointer',
                                padding: '7px 10px',
                                borderRadius: 8,
                                background: 'rgba(15, 23, 42, 0.65)',
                                border: '1px dashed rgba(226, 232, 240, 0.35)',
                                fontSize: '0.8rem',
                                color: '#e2e8f0',
                              }}
                            >
                              <UploadCloud size={14} color="#7dd3fc" />
                              <span>
                                {editingLesson.uploading
                                  ? `Uploading ${editingLesson.uploadPct || 0}%...`
                                  : editingLesson.newVideoUploaded
                                    ? `New Video Ready ✓ (${editingLesson.videoFileName})`
                                    : 'Upload New Video (MP4/WebM/MOV)'}
                              </span>
                              <input
                                type="file"
                                accept=".mp4,.webm,.mov,.m4v,video/*"
                                style={{ display: 'none' }}
                                onChange={(e) =>
                                  handleUploadSingleVideo(
                                    e.target.files?.[0],
                                    (d) =>
                                      setEditingLesson((prev) => ({
                                        ...prev,
                                        videoUrl: d.streamUrl,
                                        videoFileName: d.fileName,
                                        videoStorageType: 'Local',
                                        newVideoUploaded: true,
                                      })),
                                    (uploading, uploadPct) =>
                                      setEditingLesson((prev) => (prev ? { ...prev, uploading, uploadPct } : prev))
                                  )
                                }
                              />
                            </label>
                            {editingLesson.videoFileName && !editingLesson.newVideoUploaded && (
                              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                Current: {editingLesson.videoFileName}
                              </span>
                            )}
                          </div>
                          <button type="submit" className="btn btn-emerald btn-sm" disabled={editingLesson.uploading}>
                            {editingLesson.uploading ? 'Uploading...' : 'Save'}
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingLesson(null)}>
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div key={les.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'rgba(255,255,255,0.05)', borderRadius: 8, fontSize: '0.84rem' }}>
                          <span>🎬 {les.title}</span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingLesson({ ...les })}>
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ background: 'rgba(239,68,68,0.25)', color: '#fecaca' }}
                              onClick={() => handleDeleteLesson(les.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Courses Table */}
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.1rem' }}>{label} ({filtered.length})</h3>
            <div className="nav-search" style={{ maxWidth: 260 }}>
              <Search size={15} color="#94a3b8" />
              <input type="text" placeholder="Search courses..." value={courseListSearch} onChange={(e) => setCourseListSearch(e.target.value)} />
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.08)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
                  <th style={{ padding: '10px 12px' }}>Course</th>
                  <th style={{ padding: '10px 12px' }}>Subject / Exam</th>
                  <th style={{ padding: '10px 12px' }}>Lessons</th>
                  <th style={{ padding: '10px 12px' }}>Price</th>
                  <th style={{ padding: '10px 12px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <td style={{ padding: '11px 12px', fontWeight: 700 }}>{c.title}</td>
                    <td style={{ padding: '11px 12px' }}><span className="badge badge-purple">{c.category}</span></td>
                    <td style={{ padding: '11px 12px' }}>{c.lessonCount}</td>
                    <td style={{ padding: '11px 12px', fontWeight: 700 }}>{Number(c.price) === 0 ? 'Free' : `₹${Number(c.price).toLocaleString('en-IN')}`}</td>
                    <td style={{ padding: '11px 12px' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => openCourseCurriculum(c.id)}>
                          <Layers size={13} /> Modules &amp; Lessons
                        </button>
                        {c.contentType === 'CourseWithCertification' && (
                          <button
                            type="button"
                            className="btn btn-gold btn-sm"
                            onClick={() => {
                              setCertSubTab('questions');
                              loadCertQuestionsForCourse(c);
                            }}
                          >
                            <HelpCircle size={13} /> Exam Questions
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn btn-sm ${Number(c.price) === 0 ? 'btn-outline' : 'btn-emerald'}`}
                          onClick={() => handleToggleCourseFree(c)}
                          title={Number(c.price) === 0 ? 'Convert this Free course to Paid' : 'Enable Free access (₹0) for this Paid course'}
                        >
                          {Number(c.price) === 0 ? (
                            <>
                              <IndianRupee size={13} /> Make Paid
                            </>
                          ) : (
                            <>
                              <Sparkles size={13} /> Make Free
                            </>
                          )}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCourse({ ...c })}>
                          <Pencil size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: 'rgba(239,68,68,0.26)', color: '#fecaca' }}
                          onClick={() => handleDeleteCourse(c)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Reusable Add Course + Modules + Lessons Wizard
  const renderCourseWizard = (contentType) => {
    const isFreeMode = contentType === 'FreeCourse';
    return (
    <form className="card" onSubmit={(e) => handleSubmitFullCourse(e, contentType)}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.12rem' }}>
        {contentType === 'CourseWithCertification' ? (
          <><Award size={19} color="#fbbf24" /> Add Certification Course (Complete 100% + Pass Exam → Certificate)</>
        ) : isFreeMode ? (
          <><Sparkles size={19} color="#34d399" /> Add Free Course (₹0 — Instant Free Access for All Students)</>
        ) : (
          <><BookOpen size={19} color="#38bdf8" /> Add Completion Course (Includes Completion Certificate on 100%)</>
        )}
      </h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 12 }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Course Title</label>
          <input className="text-input" required placeholder="Enter course title..." value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Target Exam / Subject</label>
          <input className="text-input" required placeholder="e.g. SSC-CGL, SBI PO, UPSC..." value={courseForm.category} onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Price (₹)</label>
          {isFreeMode ? (
            <input className="text-input" value="₹0 (Free)" disabled style={{ opacity: 0.85, color: '#34d399', fontWeight: 700 }} />
          ) : (
            <input className="text-input" type="number" min="0" value={courseForm.price} onChange={(e) => setCourseForm({ ...courseForm, price: e.target.value })} />
          )}
        </div>
      </div>

      <div className="form-group">
        <label>Short Tagline / Subtitle (Optional)</label>
        <input
          className="text-input"
          placeholder="e.g. Complete exam syllabus with step-by-step video lectures"
          value={courseForm.subtitle}
          onChange={(e) => setCourseForm({ ...courseForm, subtitle: e.target.value })}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Syllabus &amp; Course Description</label>
          <textarea
            className="textarea-input"
            rows={4}
            required
            placeholder="Write the full syllabus overview, topics covered, and exam preparation details..."
            value={courseForm.description}
            onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
          />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>After Completion — What You Will Learn (one point per line)</label>
          <textarea
            className="textarea-input"
            rows={4}
            placeholder={'Complete syllabus coverage from basics to advanced\nSolve exam-level questions with speed & accuracy\nHands-on practical assignments & revision\nEarn a verifiable certificate on completion'}
            value={courseForm.whatYouWillLearn}
            onChange={(e) => setCourseForm({ ...courseForm, whatYouWillLearn: e.target.value })}
          />
        </div>
      </div>

      {contentType === 'CourseWithCertification' && (
        <div className="form-group" style={{ marginTop: 14, marginBottom: 0 }}>
          <label>Exam Instructions (Shown to Students Before Starting Certification Exam — one per line)</label>
          <textarea
            className="textarea-input"
            rows={4}
            placeholder={'Read each question carefully before selecting your option.\nThe countdown timer auto-submits the exam when time expires.\nDo not refresh or exit full-screen mode during the exam.\nScore the minimum passing percentage to unlock your certificate.'}
            value={courseForm.examInstructions}
            onChange={(e) => setCourseForm({ ...courseForm, examInstructions: e.target.value })}
          />
        </div>
      )}

      <div style={{ display: 'grid', gap: 12, margin: '16px 0' }}>
        {modules.map((mod, mIdx) => (
          <div key={mIdx} style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 12, padding: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
              <span className="badge badge-purple">Module {mIdx + 1}</span>
              <input
                className="text-input"
                style={{ flex: 1, padding: '6px 10px' }}
                required
                value={mod.title}
                onChange={(e) => setModules((prev) => prev.map((m, i) => (i === mIdx ? { ...m, title: e.target.value } : m)))}
              />
              {modules.length > 1 && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setModules((prev) => prev.filter((_, i) => i !== mIdx))}>
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gap: 8, paddingLeft: 8 }}>
              {mod.lessons.map((les, lIdx) => (
                <div key={lIdx} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', gap: 8, alignItems: 'center', background: 'rgba(15,23,42,0.45)', padding: 8, borderRadius: 8 }}>
                  <input
                    className="text-input"
                    style={{ padding: '6px 10px', fontSize: '0.84rem' }}
                    required
                    placeholder={`Lesson ${lIdx + 1} Title`}
                    value={les.title}
                    onChange={(e) =>
                      setModules((prev) =>
                        prev.map((m, i) =>
                          i === mIdx ? { ...m, lessons: m.lessons.map((l, j) => (j === lIdx ? { ...l, title: e.target.value } : l)) } : m
                        )
                      )
                    }
                  />
                  <div>
                    <input type="file" accept=".mp4,.webm,.mov,.m4v,video/*" style={{ fontSize: '0.74rem', maxWidth: 200 }} onChange={(e) => handleWizardVideoUpload(mIdx, lIdx, e.target.files?.[0])} />
                    {les.uploading && <div style={{ fontSize: '0.72rem', color: '#38bdf8' }}>Uploading {les.uploadPct}%...</div>}
                    {les.videoUrl && !les.uploading && <div style={{ fontSize: '0.72rem', color: '#34d399', fontWeight: 700 }}>✓ Ready</div>}
                  </div>
                  {mod.lessons.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setModules((prev) =>
                          prev.map((m, i) => (i === mIdx ? { ...m, lessons: m.lessons.filter((_, j) => j !== lIdx) } : m))
                        )
                      }
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setModules((prev) => prev.map((m, i) => (i === mIdx ? { ...m, lessons: [...m.lessons, createEmptyLesson()] } : m)))
                  }
                >
                  <Video size={13} /> + Add Lesson
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn btn-outline" onClick={() => setModules((prev) => [...prev, createEmptyModule(prev.length + 1)])}>
          <FolderPlus size={15} /> + Add Module
        </button>
        <button type="submit" className="btn btn-emerald" disabled={savingCourse}>
          {savingCourse ? 'Saving...' : 'Submit Course, Modules & Lessons'}
        </button>
      </div>
    </form>
  );
  };

  // Exam-wise filter for Mock Tests
  const dynamicMockExams = ['All', ...Array.from(new Set(mockTests.map((m) => m.examCategory).filter(Boolean)))];
  const filteredMocks = mockTests.filter((m) => {
    const examOk = selectedExamFilter === 'All' || m.examCategory === selectedExamFilter;
    const q = mockListSearch.trim().toLowerCase();
    const searchOk = !q || m.title.toLowerCase().includes(q) || m.examCategory.toLowerCase().includes(q);
    return examOk && searchOk;
  });

  const searchedCertCourses = certCourses.filter(
    (c) => c.title.toLowerCase().includes(courseSearchText.toLowerCase()) || c.category.toLowerCase().includes(courseSearchText.toLowerCase())
  );
  const recentCertCourses = [...certCourses].sort((a, b) => b.id - a.id).slice(0, 5);

  const filteredStudents = students.filter(
    (s) => s.fullName.toLowerCase().includes(studentSearch.toLowerCase()) || s.email.toLowerCase().includes(studentSearch.toLowerCase())
  );
  const filteredEnrollments = enrollments.filter(
    (e) =>
      e.studentName.toLowerCase().includes(accessSearch.toLowerCase()) ||
      e.studentEmail.toLowerCase().includes(accessSearch.toLowerCase()) ||
      e.courseTitle.toLowerCase().includes(accessSearch.toLowerCase())
  );

  return (
    <div className="container" style={{ padding: '24px 22px 48px' }}>
      {statusMsg && (
        <div className="toast">
          <CheckCircle2 size={18} color="#34d399" /> {statusMsg}
        </div>
      )}

      {/* ==================== DASHBOARD ==================== */}
      {activeTab === 'dashboard' && (
        <div style={{ display: 'grid', gap: 22 }} className="animate-in">
          <div>
            <h1 style={{ fontSize: '1.75rem', marginBottom: 4 }}>Admin Dashboard</h1>
            <p style={{ color: '#cbd5e1', fontSize: '0.92rem' }}>
              Manage Certification Courses, Completion Courses (with Completion Certificate), Exam-wise Mock Tests, and Students.
            </p>
          </div>

          {stats && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <IndianRupee size={28} color="#34d399" />
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Total Revenue</div>
                  <strong style={{ fontSize: '1.4rem', color: '#34d399' }}>₹{Number(stats.totalRevenue).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <Award size={28} color="#fbbf24" />
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Certification Courses</div>
                  <strong style={{ fontSize: '1.4rem' }}>{certCourses.length}</strong>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <BookOpen size={28} color="#38bdf8" />
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Completion Courses</div>
                  <strong style={{ fontSize: '1.4rem' }}>{compCourses.length}</strong>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <FileCheck2 size={28} color="#a78bfa" />
                <div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Mock Tests / Students</div>
                  <strong style={{ fontSize: '1.4rem' }}>{mockTests.length} / {stats.totalStudents}</strong>
                </div>
              </div>
            </div>
          )}

          {/* Quick Action Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Award size={26} color="#fbbf24" />
              <h3>1. Certification Courses</h3>
              <p style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>View, edit, delete courses, manage modules &amp; lessons, and add Certification Exam questions.</p>
              <button className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }} onClick={() => setActiveTab('certCourses')}>
                Open Certification Courses →
              </button>
            </div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <BookOpen size={26} color="#38bdf8" />
              <h3>2. Completion Courses</h3>
              <p style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>Manage self-paced courses with modules, lessons, and automatic Completion Certificate at 100%.</p>
              <button className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }} onClick={() => setActiveTab('compCourses')}>
                Open Completion Courses →
              </button>
            </div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <FileCheck2 size={26} color="#34d399" />
              <h3>3. Mock Tests (Exam-wise)</h3>
              <p style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>View mock tests exam-wise, edit/delete mock tests, and edit/delete/add CBT questions.</p>
              <button className="btn btn-emerald btn-sm" style={{ marginTop: 'auto' }} onClick={() => setActiveTab('mockTests')}>
                Open Mock Tests →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 1. CERTIFICATION COURSES ==================== */}
      {activeTab === 'certCourses' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h1 style={{ fontSize: '1.5rem' }}>1. Certification Courses</h1>
            <div className="tabs">
              <button className={`tab-btn ${certSubTab === 'view' ? 'active' : ''}`} onClick={() => setCertSubTab('view')}>
                View Certification Courses ({certCourses.length})
              </button>
              <button className={`tab-btn ${certSubTab === 'add' ? 'active' : ''}`} onClick={() => setCertSubTab('add')}>
                + Add Certification Course
              </button>
              <button className={`tab-btn ${certSubTab === 'questions' ? 'active' : ''}`} onClick={() => setCertSubTab('questions')}>
                Manage Exam Questions
              </button>
            </div>
          </div>

          {certSubTab === 'view' && renderCourseListAndManager(certCourses, 'Certification Courses')}
          {certSubTab === 'add' && renderCourseWizard('CourseWithCertification')}
          {certSubTab === 'questions' && (
            <div className="card">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.12rem' }}>
                <HelpCircle size={19} color="#38bdf8" /> Select Certification Course &amp; Add Exam Questions
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div className="nav-search" style={{ maxWidth: 380, flex: '1 1 240px' }}>
                  <Search size={15} color="#94a3b8" />
                  <input type="text" placeholder="Search certification course..." value={courseSearchText} onChange={(e) => { setCourseSearchText(e.target.value); setQuestionStageOpen(false); }} />
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!pickedCourseForQuestions}
                  onClick={() => loadCertQuestionsForCourse(pickedCourseForQuestions)}
                >
                  Load Exam Questions <ArrowRight size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {(courseSearchText.trim() ? searchedCertCourses : recentCertCourses).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`btn btn-sm ${pickedCourseForQuestions?.id === c.id ? 'btn-emerald' : 'btn-outline'}`}
                    onClick={() => loadCertQuestionsForCourse(c)}
                  >
                    {recentlyAddedIds.includes(c.id) && <Sparkles size={12} color="#fde68a" />} [{c.category}] {c.title}
                  </button>
                ))}
              </div>

              {questionStageOpen && pickedCourseForQuestions && (
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.16)', paddingTop: 18, display: 'grid', gap: 18 }}>
                  {/* Certification Exam Settings (Duration, +Marks, -Negative, Passing %) */}
                  <form
                    onSubmit={handleSaveCertExamSettings}
                    style={{
                      background: 'rgba(56, 189, 248, 0.1)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: 14,
                      padding: 16,
                    }}
                  >
                    <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>
                      Exam Settings (Duration, Marks &amp; Negative Marking)
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Exam Title</label>
                        <input
                          className="text-input"
                          required
                          value={certExamSettings.title}
                          onChange={(e) => setCertExamSettings({ ...certExamSettings, title: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Duration (Mins)</label>
                        <input
                          className="text-input"
                          type="number"
                          min="5"
                          required
                          value={certExamSettings.durationMinutes}
                          onChange={(e) => setCertExamSettings({ ...certExamSettings, durationMinutes: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>+ Marks / Qn</label>
                        <input
                          className="text-input"
                          type="number"
                          step="0.5"
                          min="0.5"
                          required
                          value={certExamSettings.marksPerQuestion}
                          onChange={(e) => setCertExamSettings({ ...certExamSettings, marksPerQuestion: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>- Negative Mark</label>
                        <input
                          className="text-input"
                          type="number"
                          step="0.25"
                          min="0"
                          required
                          value={certExamSettings.negativeMarks}
                          onChange={(e) => setCertExamSettings({ ...certExamSettings, negativeMarks: e.target.value })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>Passing %</label>
                        <input
                          className="text-input"
                          type="number"
                          min="1"
                          max="100"
                          required
                          value={certExamSettings.passingScorePercent}
                          onChange={(e) => setCertExamSettings({ ...certExamSettings, passingScorePercent: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-group" style={{ marginTop: 12, marginBottom: 12 }}>
                      <label>Exam Instructions (Shown Before Start — one per line)</label>
                      <textarea
                        className="textarea-input"
                        rows={3}
                        placeholder="Enter custom instructions shown to students before starting this certification exam..."
                        value={certExamSettings.instructions || ''}
                        onChange={(e) => setCertExamSettings({ ...certExamSettings, instructions: e.target.value })}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Save size={14} /> Save Exam Settings
                    </button>
                  </form>

                  {/* Existing Certification Exam Questions (Edit / Delete) */}
                  <div>
                    <h3 style={{ marginBottom: 12 }}>
                      Existing Exam Questions for {pickedCourseForQuestions.title} ({existingCertQuestions.length})
                    </h3>
                    {existingCertQuestions.length === 0 ? (
                      <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>No exam questions added yet. Add questions below.</p>
                    ) : (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {existingCertQuestions.map((eq, idx) =>
                          editingCertQuestion?.id === eq.id ? (
                            <form
                              key={eq.id}
                              onSubmit={handleSaveCertQuestionEdit}
                              style={{ background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.45)', borderRadius: 12, padding: 14, display: 'grid', gap: 8 }}
                            >
                              <strong>Editing Question {idx + 1}</strong>
                              <input
                                className="text-input"
                                required
                                value={editingCertQuestion.questionText}
                                onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, questionText: e.target.value })}
                              />
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                                <input className="text-input" required value={editingCertQuestion.optionA} onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, optionA: e.target.value })} />
                                <input className="text-input" required value={editingCertQuestion.optionB} onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, optionB: e.target.value })} />
                                <input className="text-input" required value={editingCertQuestion.optionC} onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, optionC: e.target.value })} />
                                <input className="text-input" required value={editingCertQuestion.optionD} onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, optionD: e.target.value })} />
                              </div>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <select
                                  className="select-input"
                                  value={editingCertQuestion.correctOption}
                                  onChange={(e) => setEditingCertQuestion({ ...editingCertQuestion, correctOption: e.target.value })}
                                >
                                  <option value="A">Correct: A</option>
                                  <option value="B">Correct: B</option>
                                  <option value="C">Correct: C</option>
                                  <option value="D">Correct: D</option>
                                </select>
                                <button type="submit" className="btn btn-emerald btn-sm"><Save size={13} /> Save</button>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCertQuestion(null)}>Cancel</button>
                              </div>
                            </form>
                          ) : (
                            <div
                              key={eq.id}
                              style={{ background: 'rgba(15,23,42,0.45)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}
                            >
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Q{idx + 1}. {eq.questionText}</div>
                                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4 }}>
                                  A: {eq.optionA} | B: {eq.optionB} | C: {eq.optionC} | D: {eq.optionD} •{' '}
                                  <strong style={{ color: '#34d399' }}>Ans: {eq.correctOption}</strong>
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCertQuestion({ ...eq })}>
                                  <Pencil size={12} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  style={{ background: 'rgba(239,68,68,0.25)', color: '#fecaca' }}
                                  onClick={() => handleDeleteCertQuestion(eq.id)}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Add New Questions */}
                  <form onSubmit={handleSubmitAllQuestions} style={{ borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 16, display: 'grid', gap: 14 }}>
                    <h3>Add New Questions</h3>
                  {questionsList.map((q, idx) => (
                    <div key={idx} style={{ background: 'rgba(15,23,42,0.48)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 12, padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <strong style={{ color: '#38bdf8' }}>Question {idx + 1}</strong>
                        {questionsList.length > 1 && (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuestionsList((p) => p.filter((_, i) => i !== idx))}>
                            <Trash2 size={12} /> Remove
                          </button>
                        )}
                      </div>
                      <input className="text-input" style={{ width: '100%', marginBottom: 8 }} required placeholder={`Question ${idx + 1}...`} value={q.questionText} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, questionText: e.target.value } : it)))} />
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginBottom: 8 }}>
                        <input className="text-input" required placeholder="Option A" value={q.optionA} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, optionA: e.target.value } : it)))} />
                        <input className="text-input" required placeholder="Option B" value={q.optionB} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, optionB: e.target.value } : it)))} />
                        <input className="text-input" required placeholder="Option C" value={q.optionC} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, optionC: e.target.value } : it)))} />
                        <input className="text-input" required placeholder="Option D" value={q.optionD} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, optionD: e.target.value } : it)))} />
                      </div>
                      <select className="select-input" value={q.correctOption} onChange={(e) => setQuestionsList((p) => p.map((it, i) => (i === idx ? { ...it, correctOption: e.target.value } : it)))}>
                        <option value="A">Correct: A</option>
                        <option value="B">Correct: B</option>
                        <option value="C">Correct: C</option>
                        <option value="D">Correct: D</option>
                      </select>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setQuestionsList((p) => [...p, createEmptyQuestion()])}>
                      <PlusCircle size={15} /> + Add More Question
                    </button>
                    <button type="submit" className="btn btn-emerald" disabled={savingQuestions}>
                      {savingQuestions ? 'Saving...' : `Submit ${questionsList.length} Question(s)`}
                    </button>
                  </div>
                </form>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. COMPLETION COURSES ==================== */}
      {activeTab === 'compCourses' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontSize: '1.5rem' }}>2. Completion Courses</h1>
              <span className="badge badge-free" style={{ marginTop: 4 }}>✓ Completion Certificate Enabled at 100%</span>
            </div>
            <div className="tabs">
              <button className={`tab-btn ${compSubTab === 'view' ? 'active' : ''}`} onClick={() => setCompSubTab('view')}>
                View Completion Courses ({compCourses.length})
              </button>
              <button className={`tab-btn ${compSubTab === 'add' ? 'active' : ''}`} onClick={() => setCompSubTab('add')}>
                + Add Completion Course
              </button>
            </div>
          </div>

          {compSubTab === 'view' && renderCourseListAndManager(compCourses, 'Completion Courses')}
          {compSubTab === 'add' && renderCourseWizard('OnlyCourse')}
        </div>
      )}

      {/* ==================== 2B. FREE COURSES ==================== */}
      {activeTab === 'freeCourses' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={22} color="#34d399" /> Free Courses
              </h1>
              <span className="badge badge-free" style={{ marginTop: 4 }}>✓ 100% Free — Instant Access Without Payment</span>
            </div>
            <div className="tabs">
              <button className={`tab-btn ${freeSubTab === 'view' ? 'active' : ''}`} onClick={() => setFreeSubTab('view')}>
                View Free Courses ({freeCourses.length})
              </button>
              <button className={`tab-btn ${freeSubTab === 'add' ? 'active' : ''}`} onClick={() => setFreeSubTab('add')}>
                + Add Free Course
              </button>
            </div>
          </div>

          {freeSubTab === 'view' && renderCourseListAndManager(freeCourses, 'Free Courses')}
          {freeSubTab === 'add' && renderCourseWizard('FreeCourse')}
        </div>
      )}

      {/* ==================== 3. MOCK TESTS (EXAM-WISE VIEW, EDIT, DELETE + EDIT/DELETE QUESTIONS) ==================== */}
      {activeTab === 'mockTests' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h1 style={{ fontSize: '1.5rem' }}>3. Mock Tests (Exam-wise)</h1>
            <div className="tabs">
              <button className={`tab-btn ${mockSubTab === 'view' ? 'active' : ''}`} onClick={() => setMockSubTab('view')}>
                View &amp; Manage Mock Tests ({mockTests.length})
              </button>
              <button className={`tab-btn ${mockSubTab === 'add' ? 'active' : ''}`} onClick={() => setMockSubTab('add')}>
                + Create Mock Test
              </button>
            </div>
          </div>

          {mockSubTab === 'add' && (
            <form className="card" onSubmit={handleCreateMockTest}>
              <h2 style={{ marginBottom: 14, fontSize: '1.12rem' }}>Create New Mock Test (Any Exam)</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div className="form-group">
                  <label>Mock Test Title</label>
                  <input className="text-input" required placeholder="e.g. SBI PO Prelims Mock #2" value={mockForm.title} onChange={(e) => setMockForm({ ...mockForm, title: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Exam Name</label>
                  <input className="text-input" required placeholder="e.g. SSC-CGL, SBI PO, UPSC..." value={mockForm.examCategory} onChange={(e) => setMockForm({ ...mockForm, examCategory: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Price (₹)</label>
                  <input className="text-input" type="number" min="0" value={mockForm.price} onChange={(e) => setMockForm({ ...mockForm, price: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, maxWidth: 460 }}>
                <div className="form-group"><label>Mins</label><input className="text-input" type="number" min="5" value={mockForm.durationMinutes} onChange={(e) => setMockForm({ ...mockForm, durationMinutes: e.target.value })} /></div>
                <div className="form-group"><label>+ Marks</label><input className="text-input" type="number" step="0.5" value={mockForm.marksPerQuestion} onChange={(e) => setMockForm({ ...mockForm, marksPerQuestion: e.target.value })} /></div>
                <div className="form-group"><label>- Negative</label><input className="text-input" type="number" step="0.25" value={mockForm.negativeMarks} onChange={(e) => setMockForm({ ...mockForm, negativeMarks: e.target.value })} /></div>
              </div>
              <div className="form-group">
                <label>Exam Instructions (Shown Before Start — one per line, optional)</label>
                <textarea
                  className="textarea-input"
                  rows={3}
                  placeholder="Enter custom mock test instructions shown to students before starting..."
                  value={mockForm.instructions}
                  onChange={(e) => setMockForm({ ...mockForm, instructions: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-emerald">Create Mock Test &amp; Add Questions</button>
            </form>
          )}

          {mockSubTab === 'view' && (
            <div style={{ display: 'grid', gap: 20 }}>
              {/* Edit Mock Test Panel */}
              {editingMock && (
                <form className="card" onSubmit={handleSaveMockEdit}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3>Edit Mock Test</h3>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingMock(null)}><X size={14} /> Cancel</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                    <div className="form-group"><label>Title</label><input className="text-input" required value={editingMock.title} onChange={(e) => setEditingMock({ ...editingMock, title: e.target.value })} /></div>
                    <div className="form-group"><label>Exam Name</label><input className="text-input" required value={editingMock.examCategory} onChange={(e) => setEditingMock({ ...editingMock, examCategory: e.target.value })} /></div>
                    <div className="form-group"><label>Price (₹)</label><input className="text-input" type="number" min="0" value={editingMock.price} onChange={(e) => setEditingMock({ ...editingMock, price: e.target.value })} /></div>
                    <div className="form-group"><label>Mins</label><input className="text-input" type="number" min="5" value={editingMock.durationMinutes} onChange={(e) => setEditingMock({ ...editingMock, durationMinutes: e.target.value })} /></div>
                    <div className="form-group"><label>+ Marks</label><input className="text-input" type="number" step="0.5" value={editingMock.marksPerQuestion} onChange={(e) => setEditingMock({ ...editingMock, marksPerQuestion: e.target.value })} /></div>
                    <div className="form-group"><label>- Negative</label><input className="text-input" type="number" step="0.25" value={editingMock.negativeMarks} onChange={(e) => setEditingMock({ ...editingMock, negativeMarks: e.target.value })} /></div>
                  </div>
                  <div className="form-group">
                    <label>Exam Instructions (one per line)</label>
                    <textarea
                      className="textarea-input"
                      rows={3}
                      placeholder="Custom instructions shown before starting this mock test..."
                      value={editingMock.instructions || ''}
                      onChange={(e) => setEditingMock({ ...editingMock, instructions: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-emerald btn-sm"><Save size={14} /> Save Mock Test</button>
                </form>
              )}

              {/* Manage Mock Test Questions (View / Edit / Delete / Add More) */}
              {managingMockDetail && (
                <div className="card" style={{ borderColor: 'rgba(52,211,153,0.45)', display: 'grid', gap: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <span className="badge badge-purple" style={{ marginBottom: 4 }}>{managingMockDetail.examCategory} • Questions Manager</span>
                      <h3>{managingMockDetail.title} ({managingMockDetail.questions?.length || 0} Questions)</h3>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setManagingMockDetail(null)}><X size={14} /> Close</button>
                  </div>

                  {/* Existing Questions List with Edit & Delete */}
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(managingMockDetail.questions || []).map((q, idx) =>
                      editingMockQuestion?.id === q.id ? (
                        <form key={q.id} onSubmit={handleSaveMockQuestionEdit} style={{ background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.4)', borderRadius: 12, padding: 14, display: 'grid', gap: 8 }}>
                          <strong>Editing Question {idx + 1}</strong>
                          <input className="text-input" required value={editingMockQuestion.questionText} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, questionText: e.target.value })} />
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                            <input className="text-input" required value={editingMockQuestion.optionA} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, optionA: e.target.value })} />
                            <input className="text-input" required value={editingMockQuestion.optionB} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, optionB: e.target.value })} />
                            <input className="text-input" required value={editingMockQuestion.optionC} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, optionC: e.target.value })} />
                            <input className="text-input" required value={editingMockQuestion.optionD} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, optionD: e.target.value })} />
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr auto auto', gap: 8 }}>
                            <select className="select-input" value={editingMockQuestion.correctOption} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, correctOption: e.target.value })}>
                              <option value="A">Ans: A</option><option value="B">Ans: B</option><option value="C">Ans: C</option><option value="D">Ans: D</option>
                            </select>
                            <input className="text-input" placeholder="Explanation" value={editingMockQuestion.explanation || ''} onChange={(e) => setEditingMockQuestion({ ...editingMockQuestion, explanation: e.target.value })} />
                            <button type="submit" className="btn btn-emerald btn-sm">Save</button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingMockQuestion(null)}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        <div key={q.id} style={{ background: 'rgba(15,23,42,0.45)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Q{idx + 1}. {q.questionText}</div>
                            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4 }}>
                              A: {q.optionA} | B: {q.optionB} | C: {q.optionC} | D: {q.optionD} • <strong style={{ color: '#34d399' }}>Ans: {q.correctOption}</strong>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingMockQuestion({ ...q })}><Pencil size={12} /> Edit</button>
                            <button type="button" className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.25)', color: '#fecaca' }} onClick={() => handleDeleteMockQuestion(q.id)}><Trash2 size={12} /></button>
                          </div>
                        </div>
                      )
                    )}
                  </div>

                  {/* Add More Questions to This Mock Test */}
                  <form onSubmit={handleAddNewMockQuestions} style={{ borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 14, display: 'grid', gap: 10 }}>
                    <strong>Add New Questions to {managingMockDetail.title}</strong>
                    {newMockQuestions.map((mq, idx) => (
                      <div key={idx} style={{ background: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 10, display: 'grid', gap: 8 }}>
                        <input className="text-input" required placeholder={`New Question ${idx + 1}...`} value={mq.questionText} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, questionText: e.target.value } : it)))} />
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                          <input className="text-input" required placeholder="Option A" value={mq.optionA} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, optionA: e.target.value } : it)))} />
                          <input className="text-input" required placeholder="Option B" value={mq.optionB} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, optionB: e.target.value } : it)))} />
                          <input className="text-input" required placeholder="Option C" value={mq.optionC} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, optionC: e.target.value } : it)))} />
                          <input className="text-input" required placeholder="Option D" value={mq.optionD} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, optionD: e.target.value } : it)))} />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 8 }}>
                          <select className="select-input" value={mq.correctOption} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, correctOption: e.target.value } : it)))}>
                            <option value="A">Ans: A</option><option value="B">Ans: B</option><option value="C">Ans: C</option><option value="D">Ans: D</option>
                          </select>
                          <input className="text-input" placeholder="Solution Explanation" value={mq.explanation} onChange={(e) => setNewMockQuestions((p) => p.map((it, i) => (i === idx ? { ...it, explanation: e.target.value } : it)))} />
                        </div>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setNewMockQuestions((p) => [...p, createEmptyMockQ()])}>
                        <PlusCircle size={14} /> + Add More Question
                      </button>
                      <button type="submit" className="btn btn-emerald btn-sm">
                        Save {newMockQuestions.length} Question(s)
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Exam-wise Filter Bar + Mock Tests Table */}
              <div className="card" style={{ padding: 20 }}>
                <div className="category-bar" style={{ marginBottom: 14 }}>
                  <div className="tabs">
                    {dynamicMockExams.map((ex) => (
                      <button key={ex} className={`tab-btn ${selectedExamFilter === ex ? 'active' : ''}`} onClick={() => setSelectedExamFilter(ex)}>
                        {ex === 'All' ? 'All Exams' : ex}
                      </button>
                    ))}
                  </div>
                  <div className="nav-search" style={{ maxWidth: 240 }}>
                    <Search size={15} color="#94a3b8" />
                    <input type="text" placeholder="Search mock tests..." value={mockListSearch} onChange={(e) => setMockListSearch(e.target.value)} />
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.08)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
                        <th style={{ padding: '10px 12px' }}>Mock Test</th>
                        <th style={{ padding: '10px 12px' }}>Exam</th>
                        <th style={{ padding: '10px 12px' }}>Qs / Mins</th>
                        <th style={{ padding: '10px 12px' }}>Price</th>
                        <th style={{ padding: '10px 12px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMocks.map((m) => (
                        <tr key={m.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                          <td style={{ padding: '11px 12px', fontWeight: 700 }}>{m.title}</td>
                          <td style={{ padding: '11px 12px' }}><span className="badge badge-purple">{m.examCategory}</span></td>
                          <td style={{ padding: '11px 12px' }}>{m.questionCount} Qs • {m.durationMinutes}m</td>
                          <td style={{ padding: '11px 12px', fontWeight: 700 }}>{m.isFree ? 'Free' : `₹${Number(m.price).toFixed(0)}`}</td>
                          <td style={{ padding: '11px 12px' }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => openMockManager(m.id)}>
                                <HelpCircle size={13} /> Questions
                              </button>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingMock({ ...m })}>
                                <Pencil size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ background: 'rgba(239,68,68,0.26)', color: '#fecaca' }}
                                onClick={() => handleDeleteMockTest(m)}
                              >
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== STUDENTS & CASH ENROLL ==================== */}
      {activeTab === 'students' && (
        <div style={{ display: 'grid', gap: 22 }}>
          <form className="card" onSubmit={handleCashEnroll}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.12rem' }}>
              <PlusCircle size={19} color="#34d399" /> Add Student &amp; Assign Course (Cash Payment)
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
              <div className="form-group" style={{ marginBottom: 0 }}><label>Student Name</label><input className="text-input" required placeholder="e.g. Rohan Verma" value={cashForm.fullName} onChange={(e) => setCashForm({ ...cashForm, fullName: e.target.value })} /></div>
              <div className="form-group" style={{ marginBottom: 0 }}><label>Student Email</label><input className="text-input" type="email" required placeholder="rohan@example.com" value={cashForm.email} onChange={(e) => setCashForm({ ...cashForm, email: e.target.value })} /></div>
              <div className="form-group" style={{ marginBottom: 0 }}><label>Password (default: Student123!)</label><input className="text-input" placeholder="Student123!" value={cashForm.password} onChange={(e) => setCashForm({ ...cashForm, password: e.target.value })} /></div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Assign Course</label>
                <select
                  className="select-input"
                  required
                  value={cashForm.courseId}
                  onChange={(e) => {
                    const picked = courses.find((c) => String(c.id) === e.target.value);
                    setCashForm({ ...cashForm, courseId: e.target.value, amountPaid: picked ? String(picked.price) : cashForm.amountPaid });
                  }}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>[{c.category}] {c.title} (₹{Number(c.price).toFixed(0)})</option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}><label>Cash Received (₹)</label><input className="text-input" type="number" min="0" required value={cashForm.amountPaid} onChange={(e) => setCashForm({ ...cashForm, amountPaid: e.target.value })} /></div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-emerald">Receive Cash &amp; Enroll Student</button>
            </div>
          </form>

          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.15rem' }}>All Students Status ({filteredStudents.length})</h2>
              <div className="nav-search" style={{ maxWidth: 260 }}>
                <Search size={15} color="#94a3b8" />
                <input type="text" placeholder="Search student..." value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.08)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
                    <th style={{ padding: '10px 12px' }}>Student</th>
                    <th style={{ padding: '10px 12px' }}>Courses &amp; Progress</th>
                    <th style={{ padding: '10px 12px' }}>Mock Tests</th>
                    <th style={{ padding: '10px 12px' }}>Certificates</th>
                    <th style={{ padding: '10px 12px' }}>Total Paid</th>
                    <th style={{ padding: '10px 12px' }}>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <td style={{ padding: '11px 12px' }}>
                        <div style={{ fontWeight: 700 }}>{s.fullName}</div>
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>{s.email}</div>
                      </td>
                      <td style={{ padding: '11px 12px', minWidth: 160 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
                          <span>{s.enrolledCoursesCount} enrolled</span><strong>{s.avgCourseProgress}%</strong>
                        </div>
                        <div className="progress-track" style={{ height: 7 }}><div className="progress-fill" style={{ width: `${s.avgCourseProgress}%` }} /></div>
                      </td>
                      <td style={{ padding: '11px 12px' }}><strong>{s.mockTestsAttempted}</strong> attempts</td>
                      <td style={{ padding: '11px 12px', fontWeight: 700 }}>{s.certificatesEarned}</td>
                      <td style={{ padding: '11px 12px', fontWeight: 800, color: '#38bdf8' }}>₹{Number(s.totalSpent).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '11px 12px', color: '#94a3b8', fontSize: '0.78rem' }}>{new Date(s.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== COURSE-WISE ACCESS ==================== */}
      {activeTab === 'access' && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.15rem' }}>Course-wise Student Subscriptions ({filteredEnrollments.length})</h2>
            <div className="nav-search" style={{ maxWidth: 280 }}>
              <Search size={15} color="#94a3b8" />
              <input type="text" placeholder="Filter student or course..." value={accessSearch} onChange={(e) => setAccessSearch(e.target.value)} />
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.08)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
                  <th style={{ padding: '10px 12px' }}>Student</th>
                  <th style={{ padding: '10px 12px' }}>Course</th>
                  <th style={{ padding: '10px 12px' }}>Progress</th>
                  <th style={{ padding: '10px 12px' }}>Status</th>
                  <th style={{ padding: '10px 12px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEnrollments.map((row) => (
                  <tr key={row.enrollmentId} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <td style={{ padding: '11px 12px' }}>
                      <div style={{ fontWeight: 700 }}>{row.studentName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{row.studentEmail}</div>
                    </td>
                    <td style={{ padding: '11px 12px', fontWeight: 600 }}>{row.courseTitle}</td>
                    <td style={{ padding: '11px 12px', fontWeight: 700 }}>{row.progressPercent}%</td>
                    <td style={{ padding: '11px 12px' }}>
                      {row.isActive ? (
                        <span className="badge badge-free">Active</span>
                      ) : (
                        <span className="badge" style={{ background: 'rgba(239,68,68,0.22)', color: '#fca5a5' }}>Inactive</span>
                      )}
                    </td>
                    <td style={{ padding: '11px 12px' }}>
                      <button type="button" className={`btn btn-sm ${row.isActive ? 'btn-outline' : 'btn-emerald'}`} onClick={() => handleToggleEnrollment(row)}>
                        {row.isActive ? <><ToggleLeft size={15} /> Deactivate</> : <><ToggleRight size={15} /> Activate</>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== RAZORPAY PAYMENT SETTINGS ==================== */}
      {activeTab === 'payments' && (
        <form className="card" style={{ maxWidth: 720 }} onSubmit={handleSaveRazorpay}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '1.25rem' }}>
              <CreditCard size={22} color="#38bdf8" /> Razorpay Payment Gateway Settings
            </h2>
            <span className={`badge ${razorpayForm.keyId && razorpayForm.keySecret ? 'badge-free' : 'badge-bestseller'}`}>
              {razorpayForm.keyId && razorpayForm.keySecret ? 'Configured' : 'Keys Not Set'}
            </span>
          </div>

          <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 20 }}>
            Configure your Razorpay API URL, Checkout Script URL, Key ID, and Key Secret. Changes take effect immediately for all student Course &amp; Mock Test payments.
          </p>

          <div className="form-group">
            <label>Razorpay API Base URL</label>
            <input
              className="text-input"
              required
              placeholder="https://api.razorpay.com/v1"
              value={razorpayForm.apiBaseUrl}
              onChange={(e) => setRazorpayForm({ ...razorpayForm, apiBaseUrl: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Razorpay Checkout Script URL</label>
            <input
              className="text-input"
              required
              placeholder="https://checkout.razorpay.com/v1/checkout.js"
              value={razorpayForm.checkoutScriptUrl}
              onChange={(e) => setRazorpayForm({ ...razorpayForm, checkoutScriptUrl: e.target.value })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-group">
              <label>Razorpay Key ID</label>
              <input
                className="text-input"
                placeholder="rzp_test_xxxxxxxxxxxx"
                value={razorpayForm.keyId}
                onChange={(e) => setRazorpayForm({ ...razorpayForm, keyId: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Razorpay Key Secret</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="text-input"
                  style={{ flex: 1 }}
                  type={showSecret ? 'text' : 'password'}
                  placeholder="Enter Razorpay Key Secret"
                  value={razorpayForm.keySecret}
                  onChange={(e) => setRazorpayForm({ ...razorpayForm, keySecret: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowSecret((s) => !s)}
                  title={showSecret ? 'Hide secret' : 'Show secret'}
                >
                  {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 14, alignItems: 'center', marginBottom: 18 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Currency</label>
              <input
                className="text-input"
                value={razorpayForm.currency}
                onChange={(e) => setRazorpayForm({ ...razorpayForm, currency: e.target.value })}
              />
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 18, fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={razorpayForm.isEnabled}
                onChange={(e) => setRazorpayForm({ ...razorpayForm, isEnabled: e.target.checked })}
              />
              Enable Razorpay Online Payments
            </label>
          </div>

          <button type="submit" className="btn btn-emerald btn-lg" disabled={savingRazorpay}>
            <Save size={16} /> {savingRazorpay ? 'Saving...' : 'Save Razorpay Settings'}
          </button>
        </form>
      )}

      {/* ==================== VIDEO STORAGE SETTINGS (ADMIN EDITABLE) ==================== */}
      {activeTab === 'storage' && (
        <form className="card" style={{ maxWidth: 820 }} onSubmit={handleSaveStorageSettings}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8, fontSize: '1.22rem' }}>
            <HardDrive size={21} color="#7dd3fc" /> Video Storage Settings
          </h2>
          <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 18 }}>
            Configure where course videos are stored and streamed — choose Local Disk (HTTP 206 Range Streaming) or a cloud video/object storage provider.
          </p>

          {storageStats && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginBottom: 20 }}>
              <div className="hero-stat-tile" style={{ textAlign: 'left', padding: '12px 14px' }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Active Runtime Engine</div>
                <strong style={{ fontSize: '0.92rem', color: '#7dd3fc' }}>{storageStats.activeRuntimeProvider}</strong>
              </div>
              <div className="hero-stat-tile" style={{ textAlign: 'left', padding: '12px 14px' }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Stored Video Files</div>
                <strong style={{ fontSize: '1.08rem', color: '#34d399' }}>{storageStats.storedVideoCount}</strong>
              </div>
              <div className="hero-stat-tile" style={{ textAlign: 'left', padding: '12px 14px' }}>
                <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{storageStats.usageLabel || 'Storage Usage'}</div>
                <strong style={{ fontSize: '1.08rem', color: '#fbbf24' }}>{storageStats.totalSizeMb} MB</strong>
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Storage Provider</label>
            <select
              className="select-input"
              value={storageForm.provider}
              onChange={(e) => setStorageForm({ ...storageForm, provider: e.target.value })}
            >
              <option value="LocalDisk">Local Disk (HTTP 206 Range Streaming — Default)</option>
              <option value="BunnyStream">Bunny Stream (HLS Adaptive + Token Auth)</option>
              <option value="CloudflareR2">Cloudflare R2 (S3-Compatible, Zero Egress)</option>
              <option value="AwsS3">AWS S3 + CloudFront</option>
              <option value="AzureBlob">Azure Blob Storage + CDN</option>
            </select>
          </div>

          {storageForm.provider === 'LocalDisk' ? (
            <div className="form-group">
              <label>Local Video Storage Folder Path</label>
              <input
                className="text-input"
                required
                placeholder="App_Data/Videos"
                value={storageForm.localRootPath}
                onChange={(e) => setStorageForm({ ...storageForm, localRootPath: e.target.value })}
              />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
              <div className="form-group">
                <label>Endpoint / API URL</label>
                <input
                  className="text-input"
                  placeholder={
                    storageForm.provider === 'BunnyStream'
                      ? 'https://video.bunnycdn.com'
                      : storageForm.provider === 'CloudflareR2'
                        ? 'https://<account-id>.r2.cloudflarestorage.com'
                        : 'https://s3.ap-south-1.amazonaws.com'
                  }
                  value={storageForm.endpointUrl}
                  onChange={(e) => setStorageForm({ ...storageForm, endpointUrl: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  {storageForm.provider === 'BunnyStream'
                    ? 'Video Library ID'
                    : storageForm.provider === 'AzureBlob'
                      ? 'Blob Container Name'
                      : 'Bucket Name'}
                </label>
                <input
                  className="text-input"
                  placeholder="e.g. gyanodaya-videos"
                  value={storageForm.bucketOrLibraryId}
                  onChange={(e) => setStorageForm({ ...storageForm, bucketOrLibraryId: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Region (Optional)</label>
                <input
                  className="text-input"
                  placeholder="e.g. ap-south-1 or auto"
                  value={storageForm.region}
                  onChange={(e) => setStorageForm({ ...storageForm, region: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>CDN / Public Stream Base URL</label>
                <input
                  className="text-input"
                  placeholder="https://cdn.gyanodaya.in"
                  value={storageForm.cdnBaseUrl}
                  onChange={(e) => setStorageForm({ ...storageForm, cdnBaseUrl: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Access Key / Account Name</label>
                <input
                  className="text-input"
                  placeholder="Access Key ID"
                  value={storageForm.accessKey}
                  onChange={(e) => setStorageForm({ ...storageForm, accessKey: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Secret Key / API Key</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="text-input"
                    type={showStorageSecret ? 'text' : 'password'}
                    style={{ flex: 1 }}
                    placeholder="Secret key or API token"
                    value={storageForm.secretKey}
                    onChange={(e) => setStorageForm({ ...storageForm, secretKey: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowStorageSecret((s) => !s)}
                  >
                    {showStorageSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 14, alignItems: 'center', marginBottom: 18 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Max Upload Size (MB)</label>
              <input
                className="text-input"
                type="number"
                min="10"
                max="5000"
                value={storageForm.maxUploadSizeMb}
                onChange={(e) => setStorageForm({ ...storageForm, maxUploadSizeMb: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Allowed Video Extensions (comma-separated)</label>
              <input
                className="text-input"
                value={storageForm.allowedExtensions}
                onChange={(e) => setStorageForm({ ...storageForm, allowedExtensions: e.target.value })}
              />
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 18, fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={storageForm.isActive}
              onChange={(e) => setStorageForm({ ...storageForm, isActive: e.target.checked })}
            />
            Storage Configuration Active
          </label>

          {storageForm.provider === 'CloudflareR2' && (
            <div
              style={{
                background: 'rgba(125, 211, 252, 0.08)',
                border: '1px solid rgba(125, 211, 252, 0.25)',
                borderRadius: 12,
                padding: '12px 14px',
                marginBottom: 16,
                fontSize: '0.8rem',
                color: '#cbd5e1',
                lineHeight: 1.55,
              }}
            >
              <strong style={{ color: '#7dd3fc', display: 'block', marginBottom: 4 }}>
                Cloudflare R2 Free Setup (10 GB Free + ₹0 Egress + Private Auth):
              </strong>
              1. Create a <strong>private</strong> bucket in Cloudflare Dashboard → R2 (keep Public Access OFF).<br />
              2. Create an R2 API Token with <em>Object Read &amp; Write</em> permission → copy <strong>Access Key ID</strong>, <strong>Secret Access Key</strong>, and <strong>S3 Endpoint</strong> (<code>https://&lt;account-id&gt;.r2.cloudflarestorage.com</code>).<br />
              3. Set Region to <code>auto</code>, click <strong>Test R2 Connection</strong>, then <strong>Save Storage Settings</strong>. All student videos will stream via 20-minute expiring SigV4 Pre-Signed URLs!
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-emerald btn-lg" disabled={savingStorage}>
              <Save size={16} /> {savingStorage ? 'Saving...' : 'Save Storage Settings'}
            </button>
            {storageForm.provider === 'CloudflareR2' && (
              <button
                type="button"
                className="btn btn-outline btn-lg"
                disabled={testingStorage}
                onClick={handleTestStorageConnection}
              >
                <ShieldCheck size={16} /> {testingStorage ? 'Testing R2...' : 'Test R2 Connection'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* ==================== ADD USER (SEPARATE ADMIN MENU) ==================== */}
      {activeTab === 'users' && (
        <form className="card" style={{ maxWidth: 680 }} onSubmit={handleAdminCreateUser}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8, fontSize: '1.22rem' }}>
            <Users size={21} color="#38bdf8" /> Add New User
          </h2>
          <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 20 }}>
            Create a new Admin or Student user account directly. (To enroll a student with cash payment, use the Students &amp; Cash menu.)
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div className="form-group">
              <label>Full Name</label>
              <input
                className="text-input"
                required
                placeholder="e.g. Rajesh Kumar"
                value={newUserForm.fullName}
                onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Username / Email</label>
              <input
                className="text-input"
                required
                placeholder="e.g. rajesh or rajesh@gyanodaya.in"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                className="text-input"
                type="text"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>User Role</label>
                <select
                  className="select-input"
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                >
                  {(rolesList.length > 0 ? rolesList : [{ name: 'Admin' }, { name: 'Instructor' }, { name: 'Staff' }, { name: 'Student' }]).map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 8 }}>
            <PlusCircle size={16} /> Create User
          </button>
        </form>
      )}

      {/* ==================== BIOMETRIC CONFIG & PAYROLL MANAGEMENT ==================== */}
      {(activeTab === 'biometric' || activeTab === 'payroll') && (
        <HrPayrollSection mode={activeTab} notify={notify} />
      )}

      {/* ==================== MANAGE ROLES ==================== */}
      {activeTab === 'roles' && (
        <div className="split-landing">
          <form className="card" onSubmit={handleCreateRole}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.15rem' }}>
              <Shield size={19} color="#7dd3fc" /> Add New Role
            </h2>
            <div className="form-group">
              <label>Role Name</label>
              <input
                className="text-input"
                required
                placeholder="e.g. Manager, Examiner, Counsellor"
                value={newRoleForm.name}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                className="text-input"
                placeholder="Short role description..."
                value={newRoleForm.description}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <PlusCircle size={15} /> Create Role
            </button>
          </form>

          <div className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>All Roles ({rolesList.length})</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {rolesList.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <strong>{r.name}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{r.description || 'Custom role'}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setSelectedRoleForAccess(r.name);
                      setActiveTab('roleAccess');
                    }}
                  >
                    Manage Access →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MANAGE ACCESS -> ADD MENU ==================== */}
      {activeTab === 'addMenu' && (
        <div className="split-landing">
          <form className="card" onSubmit={handleCreateMenu}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: '1.15rem' }}>
              <MenuIcon size={19} color="#7dd3fc" /> Add Menu / Submenu
            </h2>
            <div className="form-group">
              <label>Menu Title</label>
              <input
                className="text-input"
                required
                placeholder="e.g. Reports or Live Batches"
                value={newMenuForm.title}
                onChange={(e) => setNewMenuForm({ ...newMenuForm, title: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Parent Menu (leave empty for Top-Level Parent)</label>
              <select
                className="select-input"
                value={newMenuForm.parentId}
                onChange={(e) => setNewMenuForm({ ...newMenuForm, parentId: e.target.value })}
              >
                <option value="">-- Top-Level Parent Menu --</option>
                {allMenusFlat
                  .filter((m) => !m.parentId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-group">
              <label>Route Path (optional for Parent Menu)</label>
              <input
                className="text-input"
                placeholder="e.g. /admin?tab=dashboard or /mock-tests"
                value={newMenuForm.path}
                onChange={(e) => setNewMenuForm({ ...newMenuForm, path: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label>Icon Name</label>
                <select
                  className="select-input"
                  value={newMenuForm.icon}
                  onChange={(e) => setNewMenuForm({ ...newMenuForm, icon: e.target.value })}
                >
                  <option value="LayoutDashboard">LayoutDashboard</option>
                  <option value="BookOpen">BookOpen</option>
                  <option value="Award">Award</option>
                  <option value="FileCheck2">FileCheck2</option>
                  <option value="Users">Users</option>
                  <option value="UserPlus">UserPlus</option>
                  <option value="Shield">Shield</option>
                  <option value="KeyRound">KeyRound</option>
                  <option value="Settings">Settings</option>
                  <option value="CreditCard">CreditCard</option>
                  <option value="Circle">Circle</option>
                </select>
              </div>
              <div className="form-group">
                <label>Sort Order</label>
                <input
                  className="text-input"
                  type="number"
                  min="1"
                  value={newMenuForm.sortOrder}
                  onChange={(e) => setNewMenuForm({ ...newMenuForm, sortOrder: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">
              <PlusCircle size={15} /> Add Menu
            </button>
          </form>

          <div className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: 14 }}>Current Menu Tree</h2>
            <div style={{ display: 'grid', gap: 12 }}>
              {allMenusTree.map((parent) => (
                <div
                  key={parent.id}
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: parent.children?.length ? 8 : 0 }}>
                    <strong>{parent.title}</strong>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ background: 'rgba(239,68,68,0.24)', color: '#fecaca' }}
                      onClick={() => handleDeleteMenu(parent)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  {(parent.children || []).length > 0 && (
                    <div style={{ display: 'grid', gap: 6, paddingLeft: 14, borderLeft: '1px solid rgba(255,255,255,0.18)' }}>
                      {parent.children.map((ch) => (
                        <div key={ch.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: '#cbd5e1' }}>
                          <span>• {ch.title} <code style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{ch.path}</code></span>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: 'rgba(239,68,68,0.2)', color: '#fecaca', padding: '4px 8px' }}
                            onClick={() => handleDeleteMenu(ch)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MANAGE ACCESS -> ADD ACCESS TO ROLE ==================== */}
      {activeTab === 'roleAccess' && (
        <div className="card" style={{ maxWidth: 820 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.2rem' }}>
              <ShieldCheck size={20} color="#34d399" /> Add Access to Role
            </h2>
            <select
              className="select-input"
              style={{ minWidth: 200 }}
              value={selectedRoleForAccess}
              onChange={(e) => setSelectedRoleForAccess(e.target.value)}
            >
              {rolesList.map((r) => (
                <option key={r.id} value={r.name}>
                  Role: {r.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
            {allMenusTree.map((parent) => (
              <div
                key={parent.id}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={roleCheckedMenuIds.includes(parent.id)}
                    onChange={() => toggleMenuId(roleCheckedMenuIds, setRoleCheckedMenuIds, parent.id)}
                  />
                  <span>{parent.title}</span>
                </label>

                {(parent.children || []).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 10, paddingLeft: 24 }}>
                    {parent.children.map((ch) => (
                      <label key={ch.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', color: '#cbd5e1', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={roleCheckedMenuIds.includes(ch.id)}
                          onChange={() => toggleMenuId(roleCheckedMenuIds, setRoleCheckedMenuIds, ch.id)}
                        />
                        <span>{ch.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button type="button" className="btn btn-emerald btn-lg" onClick={handleSaveRoleAccess}>
            <Save size={16} /> Save Access for Role &quot;{selectedRoleForAccess}&quot;
          </button>
        </div>
      )}

      {/* ==================== MANAGE ACCESS -> ADD ACCESS TO USER ==================== */}
      {activeTab === 'userAccess' && (
        <div className="card" style={{ maxWidth: 820 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.2rem' }}>
              <UserCheck size={20} color="#7dd3fc" /> Add Access to User
            </h2>
            <select
              className="select-input"
              style={{ minWidth: 260 }}
              value={selectedUserIdForAccess}
              onChange={(e) => setSelectedUserIdForAccess(e.target.value)}
            >
              {allUsersList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email}) — {u.role}
                </option>
              ))}
            </select>
          </div>

          <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 16 }}>
            Grant specific sidebar menus &amp; submenus directly to this user (in addition to their Role permissions).
          </p>

          <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
            {allMenusTree.map((parent) => (
              <div
                key={parent.id}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={userCheckedMenuIds.includes(parent.id)}
                    onChange={() => toggleMenuId(userCheckedMenuIds, setUserCheckedMenuIds, parent.id)}
                  />
                  <span>{parent.title}</span>
                </label>

                {(parent.children || []).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 10, paddingLeft: 24 }}>
                    {parent.children.map((ch) => (
                      <label key={ch.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', color: '#cbd5e1', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={userCheckedMenuIds.includes(ch.id)}
                          onChange={() => toggleMenuId(userCheckedMenuIds, setUserCheckedMenuIds, ch.id)}
                        />
                        <span>{ch.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button type="button" className="btn btn-primary btn-lg" onClick={handleSaveUserAccess} disabled={!selectedUserIdForAccess}>
            <Save size={16} /> Save Access for Selected User
          </button>
        </div>
      )}
    </div>
  );
}
