import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { Home, Dumbbell, Users, User, Moon, Sun, Globe, Plus, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { QuickWorkoutModal } from './QuickWorkoutModal';
import i18n from '../i18n/config';

import './Layout.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'Unknown error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Route render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', margin: '1rem auto', maxWidth: '420px' }}>
          <p style={{ marginBottom: '0.5rem', color: 'var(--color-text-primary)', fontWeight: 600 }}>
            {i18n.t('render_error_msg', 'Something went wrong while rendering this view.')}
          </p>
          {this.state.errorMessage && (
            <p style={{ marginBottom: '1rem', color: 'var(--color-text-secondary)', fontSize: '0.8rem', wordBreak: 'break-word' }}>
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
          >
            {i18n.t('retry', 'Retry')}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const Layout: React.FC = () => {
  const { theme, setTheme, language, setLanguage } = useSettings();
  const { t } = useTranslation();
  const location = useLocation();
  const [isQuickWorkoutOpen, setIsQuickWorkoutOpen] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const toggleLanguage = () => {
    const nextLang = language === 'ru' ? 'en' : 'ru';
    setLanguage(nextLang);
  };

  const handleQuickSuccess = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2600);
  };

  return (
    <div className="layout-container">
      <header className="top-header">
        <Link to="/" className="header-logo">
          <Dumbbell className="logo-icon" />
          <span className="logo-text">GymTracker</span>
        </Link>
        <div className="header-actions">
          <button className="icon-btn" onClick={toggleLanguage} title={t("language")}>
            <Globe size={20} />
            <span className="lang-text">{language.toUpperCase()}</span>
          </button>
          <button className="icon-btn" onClick={toggleTheme} title={t("theme")}>
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </header>

      <div className="main-content">
        <aside className="sidebar">
          <button
            className="btn-primary sidebar-add-btn"
            onClick={() => setIsQuickWorkoutOpen(true)}
          >
            <Plus size={20} />
            <span>{t("add_workout", "Добавить тренировку")}</span>
          </button>

          <nav className="nav-links">
            <NavLink to="/" end className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              <Home size={24} />
              <span>{t("dashboard")}</span>
            </NavLink>
            <NavLink to="/workouts" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              <Dumbbell size={24} />
              <span>{t("workouts")}</span>
            </NavLink>
            <NavLink to="/social" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              <Users size={24} />
              <span>{t("social")}</span>
            </NavLink>
            <NavLink to="/profile" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              <User size={24} />
              <span>{t("profile")}</span>
            </NavLink>
          </nav>
        </aside>

        <main className="page-wrapper">
          <RouteErrorBoundary key={location.pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>

      {/* Bottom Footer for Mobile with protruding circular + button */}
      <nav className="bottom-nav" aria-label="Bottom Navigation">
        <NavLink to="/" end className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
          <Home size={21} />
          <span className="bottom-nav-label">{t("dashboard")}</span>
        </NavLink>
        <NavLink to="/workouts" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
          <Dumbbell size={21} />
          <span className="bottom-nav-label">{t("workouts")}</span>
        </NavLink>

        <div className="bottom-fab-slot">
          <button
            type="button"
            className="bottom-fab"
            onClick={() => setIsQuickWorkoutOpen(true)}
            aria-label={t("add_workout", "Добавить тренировку")}
            title={t("add_workout", "Добавить тренировку")}
          >
            <Plus size={30} strokeWidth={2.75} />
          </button>
        </div>

        <NavLink to="/social" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
          <Users size={21} />
          <span className="bottom-nav-label">{t("social")}</span>
        </NavLink>
        <NavLink to="/profile" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
          <User size={21} />
          <span className="bottom-nav-label">{t("profile")}</span>
        </NavLink>
      </nav>

      {savedToast && (
        <div className="layout-toast">
          <CheckCircle2 size={18} />
          <span>{t("workout_saved_toast", "Тренировка сохранена!")}</span>
        </div>
      )}

      {isQuickWorkoutOpen && (
        <QuickWorkoutModal
          onClose={() => setIsQuickWorkoutOpen(false)}
          onSuccess={handleQuickSuccess}
        />
      )}
    </div>
  );
};
