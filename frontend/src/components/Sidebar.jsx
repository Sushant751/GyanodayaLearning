import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  FileCheck2,
  GraduationCap,
  Award,
  ShieldCheck,
  Shield,
  BookOpen,
  Users,
  UserPlus,
  UserCog,
  UserCheck,
  ToggleRight,
  LayoutDashboard,
  CreditCard,
  KeyRound,
  Menu as MenuIcon,
  Settings,
  HardDrive,
  Fingerprint,
  Wallet,
  Circle,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ICON_MAP = {
  Home,
  FileCheck2,
  GraduationCap,
  Award,
  ShieldCheck,
  Shield,
  BookOpen,
  Users,
  UserPlus,
  UserCog,
  UserCheck,
  ToggleRight,
  LayoutDashboard,
  CreditCard,
  KeyRound,
  Menu: MenuIcon,
  Settings,
  HardDrive,
  Fingerprint,
  Wallet,
  Sparkles,
  Circle,
};

function RenderIcon({ name, size = 16 }) {
  const Comp = ICON_MAP[name] || Circle;
  return <Comp size={size} />;
}

export default function Sidebar({ open, collapsed = false, onToggleCollapse, onClose, availability = {} }) {
  const { user } = useAuth();
  const location = useLocation();
  const [dynamicTree, setDynamicTree] = useState([]);
  const [openGroups, setOpenGroups] = useState({});

  useEffect(() => {
    if (!user) {
      setDynamicTree([]);
      return;
    }
    let active = true;
    api
      .get('/access/my-menus')
      .then((res) => {
        if (!active) return;
        const tree = res.data || [];
        setDynamicTree(tree);
        // Auto-expand groups on first load so submenus are immediately discoverable
        setOpenGroups((prev) => {
          const next = { ...prev };
          tree.forEach((node) => {
            if (next[node.id] === undefined) next[node.id] = true;
          });
          return next;
        });
      })
      .catch(() => {
        if (active) setDynamicTree([]);
      });
    return () => {
      active = false;
    };
  }, [user, location.pathname, location.search]);

  // Only show side menu after login
  if (!user) return null;

  const fullCurrentPath = `${location.pathname}${location.search}`;
  const isPathMatch = (targetPath) => {
    if (!targetPath) return false;
    if (targetPath.includes('?')) return fullCurrentPath === targetPath;
    return location.pathname === targetPath;
  };

  const toggleGroup = (id) => {
    if (collapsed && onToggleCollapse) {
      onToggleCollapse();
      setOpenGroups((prev) => ({ ...prev, [id]: true }));
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasDynamicMenus = dynamicTree.length > 0;

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`app-sidebar ${open ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-mobile-header">
          <strong style={{ fontSize: '1rem' }}>{hasDynamicMenus ? `${user.role} Menu` : 'Menu'}</strong>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Desktop Sidebar Header with Embedded Collapse/Expand Toggle */}
        <div className="sidebar-top-bar">
          {!collapsed && (
            <div className="sidebar-label" style={{ padding: 0 }}>
              {hasDynamicMenus ? `${user.role} Portal` : 'Student Portal'}
            </div>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand Side Menu' : 'Collapse to Icons'}
              aria-label={collapsed ? 'Expand Side Menu' : 'Collapse to Icons'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          )}
        </div>

        {hasDynamicMenus ? (
          /* DYNAMIC RBAC MENU TREE WITH COLLAPSIBLE SUBMENUS */
          <div className="sidebar-group">
            {dynamicTree.map((parent) => {
              const hasChildren = parent.children && parent.children.length > 0;
              const isExpanded = !collapsed && !!openGroups[parent.id];

              if (!hasChildren && parent.path) {
                return (
                  <Link
                    key={parent.id}
                    to={parent.path}
                    onClick={onClose}
                    title={parent.title}
                    className={`sidebar-item ${isPathMatch(parent.path) ? 'active' : ''}`}
                  >
                    <RenderIcon name={parent.icon} size={18} />
                    {!collapsed && <span>{parent.title}</span>}
                  </Link>
                );
              }

              const childActive = (parent.children || []).some((ch) => isPathMatch(ch.path));

              return (
                <div key={parent.id} className="sidebar-parent-wrap">
                  <button
                    type="button"
                    title={parent.title}
                    className={`sidebar-item sidebar-parent-btn ${childActive ? 'active' : ''}`}
                    onClick={() => toggleGroup(parent.id)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <RenderIcon name={parent.icon} size={18} />
                      {!collapsed && <span>{parent.title}</span>}
                    </span>
                    {!collapsed && (isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />)}
                  </button>

                  {isExpanded && hasChildren && (
                    <div className="sidebar-submenu">
                      {parent.children.map((child) => (
                        <Link
                          key={child.id}
                          to={child.path || '/admin'}
                          onClick={onClose}
                          title={child.title}
                          className={`sidebar-subitem ${isPathMatch(child.path) ? 'active' : ''}`}
                        >
                          <RenderIcon name={child.icon} size={14} />
                          <span>{child.title}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* STUDENT SIDE MENU — Dashboard first + Browse Catalog + non-empty sections */
          <div className="sidebar-group">
            <Link
              to="/my-learning"
              onClick={onClose}
              title="My Dashboard"
              className={`sidebar-item ${location.pathname === '/my-learning' || location.pathname === '/' ? 'active' : ''}`}
            >
              <GraduationCap size={18} /> {!collapsed && <span>My Dashboard</span>}
            </Link>
            <Link
              to="/explore"
              onClick={onClose}
              title="Browse Courses"
              className={`sidebar-item ${location.pathname === '/explore' ? 'active' : ''}`}
            >
              <BookOpen size={18} /> {!collapsed && <span>Browse Courses</span>}
            </Link>
            {availability.hasMocks && (
              <Link
                to="/mock-tests"
                onClick={onClose}
                title="Mock Tests"
                className={`sidebar-item ${location.pathname.startsWith('/mock-tests') ? 'active' : ''}`}
              >
                <FileCheck2 size={18} /> {!collapsed && <span>Mock Tests</span>}
              </Link>
            )}
            {availability.hasCertificates && (
              <Link
                to="/certificates"
                onClick={onClose}
                title="Certificates"
                className={`sidebar-item ${location.pathname === '/certificates' ? 'active' : ''}`}
              >
                <Award size={18} /> {!collapsed && <span>Certificates</span>}
              </Link>
            )}
            <Link
              to="/verify"
              onClick={onClose}
              title="Verify Certificate"
              className={`sidebar-item ${location.pathname.startsWith('/verify') ? 'active' : ''}`}
            >
              <ShieldCheck size={18} /> {!collapsed && <span>Verify Certificate</span>}
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
