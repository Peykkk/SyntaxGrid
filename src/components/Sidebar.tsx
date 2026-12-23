import {
  Code2,
  Cpu,
  FileText,
  FlaskConical,
  Home,
  Lock,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Settings,
  ShieldCheck,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { UserProfile } from '../data/types';

export type NavTab =
  | 'home'
  | 'map'
  | 'quiz'
  | 'labs'
  | 'multiplayer'
  | 'leaderboard'
  | 'profile'
  | 'settings'
  | 'terms'
  | 'privacy'
  | 'auth';

interface SidebarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  profile: UserProfile;
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

interface NavItemConfig {
  id: NavTab;
  label: string;
  icon: ReactNode;
  protected?: boolean;
}

const PRIMARY_ITEMS: NavItemConfig[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-4 h-4 shrink-0" /> },
  { id: 'map', label: 'Learning Map', icon: <MapIcon className="w-4 h-4 shrink-0" /> },
  { id: 'quiz', label: 'Quiz', icon: <Code2 className="w-4 h-4 shrink-0" />, protected: true },
  { id: 'labs', label: 'Labs', icon: <FlaskConical className="w-4 h-4 shrink-0" />, protected: true },
  { id: 'multiplayer', label: 'Multiplayer', icon: <Swords className="w-4 h-4 shrink-0" />, protected: true },
  { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-4 h-4 shrink-0" /> },
];

const ACCOUNT_ITEMS: NavItemConfig[] = [
  { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4 shrink-0" />, protected: true },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  { id: 'terms', label: 'Terms & Conditions', icon: <FileText className="w-4 h-4 shrink-0" /> },
  { id: 'privacy', label: 'Privacy Policy', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
];

export function Sidebar({
  activeTab,
  onNavigate,
  profile,
  isAuthenticated,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [suppressExpand, setSuppressExpand] = useState(false);

  const desktopExpanded = !suppressExpand && (isHovered || hasFocus);

  useEffect(() => {
    const isMenuOpen = desktopExpanded || mobileOpen;
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [desktopExpanded, mobileOpen]);

  const collapseDesktopSidebar = () => {
    setIsHovered(false);
    setHasFocus(false);
    setSuppressExpand(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleSelect = (tab: NavTab) => {
    onNavigate(tab);
    setMobileOpen(false);
    collapseDesktopSidebar();
  };

  const renderContent = (expanded: boolean, isMobile = false) => (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Brand Header */}
      <div
        className={`h-16 flex items-center border-b border-[#1E2530] shrink-0 transition-all duration-200 ${
          expanded ? 'px-4 justify-between' : 'px-0 justify-center'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label="SyntaxGrid Home"
          title="SyntaxGrid"
          className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
        >
          <span className="w-9 h-9 rounded-lg bg-cyan-500/12 border border-cyan-500/35 flex items-center justify-center text-cyan-400 group-hover:border-cyan-400 transition-colors shrink-0">
            <Cpu className="w-4 h-4" />
          </span>
          {expanded && (
            <span className="font-display text-2xl font-bold tracking-tight text-slate-100 group-hover:text-cyan-400 transition-colors whitespace-nowrap">
              SyntaxGrid
            </span>
          )}
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation Sections */}
      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-4 space-y-5"
        aria-label={isMobile ? 'Mobile navigation' : 'Primary'}
      >
        <div className="space-y-1">
          {expanded ? (
            <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
              Arena
            </div>
          ) : (
            <div className="h-2" aria-hidden="true" />
          )}
          {PRIMARY_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const isLocked = Boolean(item.protected && !isAuthenticated);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={!expanded ? (isLocked ? `${item.label} (Sign in required)` : item.label) : undefined}
                aria-label={isLocked ? `${item.label}, sign in required` : item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative w-full h-10 flex items-center rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  expanded ? 'px-3 justify-between gap-2.5' : 'px-0 justify-center'
                } ${
                  isActive
                    ? 'bg-cyan-500/12 text-cyan-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#141922]'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-cyan-400"
                    aria-hidden="true"
                  />
                )}
                <span className={`flex items-center min-w-0 ${expanded ? 'gap-3' : 'justify-center relative'}`}>
                  {item.icon}
                  {!expanded && isLocked && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 absolute -top-0.5 -right-1"
                      aria-hidden="true"
                    />
                  )}
                  {expanded && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
                {expanded && isLocked && (
                  <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-3 border-t border-[#1A2029]">
          {expanded && (
            <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
              Account & Legal
            </div>
          )}
          {ACCOUNT_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const isLocked = Boolean(item.protected && !isAuthenticated);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={!expanded ? (isLocked ? `${item.label} (Sign in required)` : item.label) : undefined}
                aria-label={isLocked ? `${item.label}, sign in required` : item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative w-full h-10 flex items-center rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  expanded ? 'px-3 justify-between gap-2.5' : 'px-0 justify-center'
                } ${
                  isActive
                    ? 'bg-cyan-500/12 text-cyan-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#141922]'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-cyan-400"
                    aria-hidden="true"
                  />
                )}
                <span className={`flex items-center min-w-0 ${expanded ? 'gap-3' : 'justify-center relative'}`}>
                  {item.icon}
                  {!expanded && isLocked && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 absolute -top-0.5 -right-1"
                      aria-hidden="true"
                    />
                  )}
                  {expanded && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
                {expanded && isLocked && (
                  <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Auth / User Card */}
      <div className="p-2.5 border-t border-[#1E2530] shrink-0">
        {isAuthenticated ? (
          expanded ? (
            <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[#11151B] border border-[#232B36]">
              <button
                type="button"
                onClick={() => handleSelect('profile')}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                aria-label={`Open profile for ${profile.displayName}`}
              >
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-md object-cover shrink-0 border border-[#2C3644]"
                  />
                ) : (
                  <span
                    className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                    style={{ backgroundColor: profile.avatarColor }}
                  >
                    {profile.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {profile.displayName}
                  </div>
                  <div className="text-[11px] text-slate-400 capitalize truncate">
                    {profile.role} · Lvl {profile.level}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  collapseDesktopSidebar();
                  onSignOut();
                }}
                className="p-2 rounded-md text-slate-400 hover:text-rose-400 hover:bg-[#171C24] transition-colors cursor-pointer shrink-0"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleSelect('profile')}
              aria-label={`Open profile for ${profile.displayName}`}
              title={profile.displayName}
              className="w-full h-10 flex items-center justify-center cursor-pointer"
            >
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-md object-cover border border-[#2C3644]"
                />
              ) : (
                <span
                  className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold text-slate-950"
                  style={{ backgroundColor: profile.avatarColor }}
                >
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              collapseDesktopSidebar();
              onSignIn();
            }}
            aria-label="Sign In / Sign Up"
            title={!expanded ? 'Sign In / Sign Up' : undefined}
            className={`w-full h-10 inline-flex items-center justify-center rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer ${
              expanded ? 'gap-2 px-4' : 'px-0'
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            {expanded && <span className="whitespace-nowrap">Sign In / Sign Up</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Rail Spacer so main content never shifts on hover */}
      <div className="hidden md:block md:w-[68px] md:shrink-0" aria-hidden="true" />

      {/* Desktop Collapsible Hover-to-Expand Left Sidebar */}
      <aside
        onMouseEnter={() => {
          if (!suppressExpand) setIsHovered(true);
        }}
        onMouseLeave={() => {
          setIsHovered(false);
          setSuppressExpand(false);
        }}
        onFocus={() => {
          if (!suppressExpand) setHasFocus(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHasFocus(false);
          }
        }}
        data-expanded={desktopExpanded ? 'true' : 'false'}
        className={`hidden md:flex md:flex-col fixed top-0 left-0 h-screen bg-[#0B0E13]/98 backdrop-blur-sm border-r border-[#1E2530] z-40 transition-[width,box-shadow] duration-200 ease-out ${
          desktopExpanded
            ? 'w-60 shadow-[8px_0_32px_rgba(0,0,0,0.55)] border-r-[#2C3644]'
            : 'w-[68px]'
        }`}
      >
        {renderContent(desktopExpanded, false)}
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="md:hidden sticky top-0 z-40 h-14 px-4 bg-[#0B0E13]/95 backdrop-blur-sm border-b border-[#1E2530] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#232B36] text-slate-300 hover:text-slate-100 cursor-pointer shrink-0"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-slate-100 cursor-pointer"
          >
            <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>SyntaxGrid</span>
          </button>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            aria-label={`Open profile for ${profile.displayName}`}
            className="shrink-0 cursor-pointer"
          >
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-md object-cover border border-[#2C3644]"
              />
            ) : (
              <span
                className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold text-slate-950"
                style={{ backgroundColor: profile.avatarColor }}
              >
                {profile.displayName.slice(0, 1).toUpperCase()}
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in</span>
          </button>
        )}
      </header>

      {/* Mobile Left Slide-Over Drawer (always expanded) */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#05070A]/80 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full bg-[#0B0E13] border-r border-[#1E2530] z-10 shadow-2xl">
            {renderContent(true, true)}
          </aside>
        </div>
      )}
    </>
  );
}
