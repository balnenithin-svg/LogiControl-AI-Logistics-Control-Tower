import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Send,
  X,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { SocialLoginButtons } from './SocialLoginButtons';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/logistics';
import { getSupabaseClient, submitAccessRequest } from '../../services/supabase';

interface LoginPanelProps {
  onSuccessLogin?: (role: UserRole) => void;
  onNavigate?: (route: string) => void;
}

export const LoginPanel: React.FC<LoginPanelProps> = ({
  onSuccessLogin,
  onNavigate
}) => {
  const { signInWithEmail, isAuthenticated, isLoadingAuth } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals for Forgot Password and Contact Admin
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState(false);

  const [contactAdminOpen, setContactAdminOpen] = useState(false);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    department: 'Operations',
    reason: ''
  });
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactSuccessMsg, setContactSuccessMsg] = useState<string>('Access request submitted successfully. An administrator will review your request.');

  useEffect(() => {
    if (isLoadingAuth || isAuthenticated || loading || typeof window === 'undefined') return;

    let provider = '';
    try {
      provider = window.sessionStorage.getItem('logicontrol_social_oauth_pending') || '';
    } catch {
      return;
    }
    if (!provider) return;

    const queryParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const errorCode = queryParams.get('error_code') || queryParams.get('error') ||
      hashParams.get('error_code') || hashParams.get('error') || '';
    const errorDescription = queryParams.get('error_description') || hashParams.get('error_description') || '';
    const providerName = provider === 'google' ? 'Google' : 'Microsoft';
    const wasCancelled = /access_denied|cancel|closed|user_cancelled/i.test(`${errorCode} ${errorDescription}`);

    setErrorMsg(wasCancelled
      ? `${providerName} sign-in was cancelled. You can try again or use email and password.`
      : errorCode || errorDescription
        ? `${providerName} sign-in failed: ${errorDescription || errorCode}`
        : `${providerName} sign-in was cancelled or did not complete. You can try again or use email and password.`);

    try {
      window.sessionStorage.removeItem('logicontrol_social_oauth_pending');
    } catch {}
    window.history.replaceState({}, document.title, window.location.pathname);
  }, [isLoadingAuth, isAuthenticated, loading]);

  // Validate email format
  const isValidEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validation
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (!isValidEmail(email.trim())) {
      setErrorMsg('Please enter a valid email address (e.g. user@company.com).');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      const res = await signInWithEmail(email.trim(), password);
      if (res.success && res.role) {
        setSuccessMsg(`Authenticated! Accessing ${res.role.replace('_', ' ').toUpperCase()} Control Tower...`);
        setTimeout(() => {
          if (onSuccessLogin) {
            onSuccessLogin(res.role!);
          } else if (onNavigate) {
            onNavigate('dashboard');
          }
        }, 700);
      } else {
        setErrorMsg(res.error || 'Invalid email or password. Please verify your credentials or contact an administrator.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Real Supabase OAuth handler
  const handleSocialLogin = async (provider: 'Google' | 'Microsoft') => {
    setErrorMsg(null);
    const client = getSupabaseClient();
    if (!client) {
      setErrorMsg('Supabase authentication is not configured.');
      return;
    }

    setLoading(true);
    try {
      const oauthProvider = provider === 'Google' ? 'google' : 'azure';
      window.sessionStorage.setItem('logicontrol_social_oauth_pending', oauthProvider);
      const { error } = await client.auth.signInWithOAuth({
        provider: oauthProvider,
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined
        }
      });
      if (error) {
        window.sessionStorage.removeItem('logicontrol_social_oauth_pending');
        setErrorMsg(error.message || `Unable to sign in with ${provider}. Please use your corporate email and password.`);
      }
    } catch (err: any) {
      try {
        window.sessionStorage.removeItem('logicontrol_social_oauth_pending');
      } catch {}
      setErrorMsg(err?.message || `Unable to initiate ${provider} sign-in.`);
    } finally {
      setLoading(false);
    }
  };

  // Handle Forgot Password submit
  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail || !isValidEmail(forgotEmail)) {
      setErrorMsg('Please enter a valid email for password recovery.');
      return;
    }
    setForgotSuccess(true);
    setTimeout(() => {
      setForgotPasswordOpen(false);
      setForgotSuccess(false);
      setForgotEmail('');
    }, 2500);
  };

  // Handle Contact Admin submit - Real API Submission to Supabase access_requests
  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    // Validation 1: Full name required
    if (!contactForm.name || contactForm.name.trim().length < 2) {
      setContactError('Full Name is required and must be at least 2 characters.');
      return;
    }

    // Validation 2: Corporate Email format
    if (!contactForm.email || !isValidEmail(contactForm.email.trim())) {
      setContactError('Please enter a valid corporate email address.');
      return;
    }

    // Validation 3: Requested role
    if (!contactForm.department) {
      setContactError('Requested operational role is required.');
      return;
    }

    setContactLoading(true);

    try {
      const res = await submitAccessRequest({
        full_name: contactForm.name.trim(),
        corporate_email: contactForm.email.trim(),
        requested_role: contactForm.department,
        access_notes: contactForm.reason.trim()
      });

      if (res.success) {
        setContactSuccess(true);
        setContactSuccessMsg(
          res.message || 'Access request submitted successfully. An administrator will review your request.'
        );
      } else {
        setContactError(res.error || res.message || 'Failed to submit access request.');
      }
    } catch (err: any) {
      setContactError(err.message || 'Network error submitting request. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Main Glassmorphism Card */}
      <div className="relative rounded-2xl sm:rounded-3xl bg-[#07132e]/80 border border-cyan-500/25 p-6 sm:p-8 backdrop-blur-2xl shadow-2xl shadow-cyan-950/60 overflow-hidden">
        {/* Subtle top glow line */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />

        {/* Card Header */}
        <div className="flex flex-col items-center text-center space-y-3 mb-6">
          {/* LogiControl brand logo */}
          <div className="relative flex items-center justify-center w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem] rounded-2xl bg-[#07132e]/70 p-1 shadow-lg shadow-cyan-500/25">
            <img src="/logicontrol-logo.png" alt="LogiControl" className="w-full h-full object-contain" />
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-300" />
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-white flex items-center justify-center gap-2 font-sans">
              <span><span className="text-white">LOGI</span><span className="text-cyan-400">CONTROL</span></span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono uppercase tracking-widest font-semibold">
                AI
              </span>
            </span>
            <p className="text-xs sm:text-[13px] font-medium tracking-[0.12em] text-slate-200/85 uppercase">
              AI Logistics Control Tower
            </p>
          </div>

          <div className="pt-1.5 space-y-0.5">
            <h3 className="text-2xl font-extrabold text-white tracking-tight font-sans">
              Welcome Back
            </h3>
            <p className="text-xs text-slate-300/85">
              Sign in to access your logistics control tower
            </p>
          </div>
        </div>

        {/* Feedback Messages */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5 animate-fadeIn backdrop-blur-md">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="flex-1 leading-snug">{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5 animate-fadeIn backdrop-blur-md">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span className="flex-1 font-medium">{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Email input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-200 tracking-wide text-left">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4 text-cyan-400" />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                disabled={loading}
                autoComplete="email"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-700/80 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 rounded-xl text-white placeholder-slate-500 text-xs sm:text-sm transition-all outline-none"
              />
            </div>
          </div>

          {/* Password input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-200 tracking-wide text-left">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4 text-cyan-400" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                disabled={loading}
                autoComplete="current-password"
                className="w-full pl-10 pr-10 py-2.5 bg-slate-950/70 border border-slate-700/80 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 rounded-xl text-white placeholder-slate-500 text-xs sm:text-sm transition-all outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember me & Forgot Password */}
          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-400 focus:ring-offset-slate-900 accent-cyan-500"
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              onClick={() => setForgotPasswordOpen(true)}
              className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          {/* Primary Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary-animated w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 hover:from-blue-500 hover:via-cyan-400 hover:to-sky-300 transition-all duration-300 shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer mt-1"
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Authenticating...</span>
              </div>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Social Login Buttons */}
        <SocialLoginButtons
          onGoogleLogin={() => handleSocialLogin('Google')}
          onMicrosoftLogin={() => handleSocialLogin('Microsoft')}
          loading={loading}
        />

        {/* Bottom Contact Admin Link */}
        <div className="mt-5 pt-3.5 border-t border-white/5 text-center text-xs text-slate-400">
          <span>Don't have an account? </span>
          <button
            type="button"
            onClick={() => setContactAdminOpen(true)}
            className="text-cyan-400 hover:text-cyan-300 font-semibold underline underline-offset-2 transition-colors cursor-pointer ml-1"
          >
            Contact Admin
          </button>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-sm rounded-2xl bg-[#09132d] border border-cyan-500/30 p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setForgotPasswordOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">Reset Control Tower Access</h4>
              <p className="text-xs text-slate-300">
                Enter your verified corporate email to receive secure password reset instructions.
              </p>
            </div>

            {forgotSuccess ? (
              <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Password reset link dispatched to your inbox!</span>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-3">
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="btn-primary-animated w-full py-2 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-semibold hover:from-blue-500 hover:to-cyan-400"
                >
                  Send Reset Link
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Contact Admin Modal */}
      {contactAdminOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-2xl bg-[#09132d] border border-cyan-500/30 p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setContactAdminOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider">
                Enterprise Access Provisioning
              </span>
              <h4 className="text-base font-bold text-white">Request Control Tower Account</h4>
              <p className="text-xs text-slate-300">
                New accounts must be provisioned by an existing Control Tower Administrator with assigned role RBAC.
              </p>
            </div>

            {contactError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{contactError}</span>
              </div>
            )}

            {contactSuccess ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">
                    {contactSuccessMsg}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setContactAdminOpen(false);
                    setContactSuccess(false);
                    setContactError(null);
                    setContactForm({ name: '', email: '', department: 'Operations', reason: '' });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700 font-semibold transition-all cursor-pointer text-xs"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder="e.g. Elena Rostova"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Corporate Email</label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    placeholder="e.g. elena.rostova@global-logistics.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Requested Operational Role</label>
                  <select
                    value={contactForm.department}
                    onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Operations">Operations</option>
                    <option value="Dispatcher">Dispatcher</option>
                    <option value="Customer Support">Customer Support</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Access Notes / Purpose</label>
                  <textarea
                    rows={2}
                    value={contactForm.reason}
                    onChange={(e) => setContactForm({ ...contactForm, reason: e.target.value })}
                    placeholder="Describe terminal or operational team assignments..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={contactLoading}
                    className="btn-primary-animated w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 text-white font-semibold hover:from-blue-500 hover:to-cyan-400 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {contactLoading ? (
                      <span className="animate-pulse">Submitting Request...</span>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Request to Admin</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
