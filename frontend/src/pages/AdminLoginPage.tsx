import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { getApiErrorMessage } from '../lib/api';
import './AdminLoginPage.css';

interface LocationState {
  from?: { pathname?: string };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTarget =
    (location.state as LocationState | null)?.from?.pathname || '/admin/dashboard';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-grid-bg" aria-hidden="true" />

      <div className="admin-login-container">
        <div className="admin-login-top-row">
          <Link to="/" className="admin-back-link">
            <ArrowLeft size={15} />
            <span>Back to Portfolio</span>
          </Link>
          <ThemeToggle variant="icon" />
        </div>

        <div className="admin-login-card">
          <div className="admin-login-header">
            <div className="admin-login-brand">
              <BrandLogo size={36} />
              <span className="admin-badge">
                <Shield size={12} />
                <span>Admin Portal</span>
              </span>
            </div>

            <h1 className="admin-login-title">Sign in</h1>
            <p className="admin-login-subtitle">
              Authenticate to manage portfolio projects, skills, experience, and messages.
            </p>
          </div>

          <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
            <div className="admin-field">
              <label htmlFor="admin-email" className="admin-label">
                Email address
              </label>
              <div className="admin-input-wrap">
                <Mail size={16} className="admin-input-icon" aria-hidden="true" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  className="admin-input"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="admin-password" className="admin-label">
                Password
              </label>
              <div className="admin-input-wrap">
                <Lock size={16} className="admin-input-icon" aria-hidden="true" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="admin-input admin-input-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  minLength={8}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={submitting}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="admin-login-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary admin-login-submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="admin-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>

          <p className="admin-login-footer">
            Restricted access. Single-owner portfolio administration only.
          </p>
        </div>
      </div>
    </div>
  );
}
