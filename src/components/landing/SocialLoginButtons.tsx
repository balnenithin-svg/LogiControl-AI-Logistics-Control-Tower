import React from 'react';

interface SocialLoginButtonsProps {
  onGoogleLogin: () => void;
  onMicrosoftLogin: () => void;
  loading?: boolean;
}

export const SocialLoginButtons: React.FC<SocialLoginButtonsProps> = ({
  onGoogleLogin,
  onMicrosoftLogin,
  loading = false
}) => {
  return (
    <div className="space-y-3.5">
      {/* Divider with text */}
      <div className="relative flex items-center justify-center my-4">
        <div className="border-t border-slate-700/60 w-full" />
        <span className="bg-transparent px-3 text-[11px] uppercase tracking-wider text-slate-400 font-medium">
          or continue with
        </span>
        <div className="border-t border-slate-700/60 w-full" />
      </div>

      {/* Two social login buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Google button */}
        <button
          type="button"
          onClick={onGoogleLogin}
          disabled={loading}
          className="flex items-center justify-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-700/70 hover:border-slate-500 text-xs font-semibold text-slate-200 transition-all duration-200 hover:shadow-md hover:shadow-black/40 disabled:opacity-50 cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.25 21.37 7.34 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.26C.46 8.17 0 9.97 0 12s.46 3.83 1.26 5.42l4.02-3.15z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.63 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
            />
          </svg>
          <span className="truncate">Sign in with Google</span>
        </button>

        {/* Microsoft button */}
        <button
          type="button"
          onClick={onMicrosoftLogin}
          disabled={loading}
          className="flex items-center justify-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-700/70 hover:border-slate-500 text-xs font-semibold text-slate-200 transition-all duration-200 hover:shadow-md hover:shadow-black/40 disabled:opacity-50 cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23">
            <path fill="#f35325" d="M1 1h10v10H1z" />
            <path fill="#81bc06" d="M12 1h10v10H12z" />
            <path fill="#05a6f0" d="M1 12h10v10H1z" />
            <path fill="#ffba08" d="M12 12h10v10H12z" />
          </svg>
          <span className="truncate">Sign in with Microsoft</span>
        </button>
      </div>
    </div>
  );
};
