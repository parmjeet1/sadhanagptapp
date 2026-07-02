import { useNavigate } from 'react-router-dom';
import LogoIcon from '../components/shared/LogoIcon';
import GoogleButton from '../components/shared/GoogleButton';
import FooterNote from '../components/shared/FooterNote';
import { useEffect, useState } from 'react';
import { postRequest } from '../services/api';
import { processResponse } from '../utils/apiUtils';
import { motion, AnimatePresence } from 'framer-motion';

const Login = () => {

  const navigate = useNavigate();
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type) => {
    setToast({ show: true, message: message, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  // Keep the exact same Google auth action as the GoogleButton component.
  const handleGoogleLogin = () => {
    window.location.href = import.meta.env.VITE_GOOGLE_AUTH_URL;
  };

  useEffect(() => {
    // Capture referral link (?ref=BASE64_ENCODED_USER_ID)
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      try {
        const counsellorId = atob(ref);
        postRequest('/verify-counsellor', { counsellor_id: counsellorId }, (response) => {
          const data = response?.data;

          if (data?.status === 1) {
            // ✅ Valid counsellor → store in localStorage
            localStorage.setItem('referred_counsellor_id', counsellorId);
            const msg = Array.isArray(data.message) ? data.message[0] : data.message;
            showToast(msg || "Referral applied successfully!", "success");
            console.log("Referral verified.", data.data);
          } else {
            // ❌ Invalid or missing counsellor
            localStorage.removeItem('referred_counsellor_id');
            const msg = Array.isArray(data?.message) ? data.message[0] : (data?.message || "Invalid referral link.");
            showToast(msg, "error");
          }

          // Clean URL
          window.history.replaceState({}, document.title, window.location.pathname);
        });
      } catch (e) {
        localStorage.removeItem('referred_counsellor_id');
        showToast("Invalid referral link format.", "error");
        console.error("Invalid referral code", e);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  useEffect(() => {
    try {
      const rawStorage = localStorage.getItem('user_details');

      const user = JSON.parse(rawStorage || '{}');

      // If we have at least an email or token, the user has already authenticated with Google
      if (user.access_token || user.email) {
        if (user.user_type) {
          // If they already have a role, send them to dashboard or Step 2
          if (user.access_token) {
            navigate(`/${user.user_type}/dashboard`);
          } else {
            navigate(`/${user.user_type}/onboarding-step-2`);
          }
        } else {
          // If they are new and haven't picked a role yet
          navigate("/onboarding");
        }
      }
    } catch (e) {
      console.error("Error reading localStorage", e);
    }
  }, [navigate]);

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-container-padding py-section-margin overflow-hidden bg-background font-body-md text-on-background">
      {/* Background glow */}
      <div className="absolute inset-0 golden-glow pointer-events-none"></div>

      {/* Mandala watermark (recreated with a faint Material Symbol instead of bitmap) */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.05] mandala-fade pointer-events-none select-none">
        <span
          className="material-symbols-outlined text-primary"
          style={{ fontSize: '600px', lineHeight: 1 }}
        >
          filter_vintage
        </span>
      </div>

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center">

        {/* Logo Section */}
        <div className="mb-10 float-animation">
          <div className="w-24 h-24 rounded-full bg-surface-container-lowest shadow-[0px_10px_30px_rgba(42,30,22,0.05)] border border-hairline flex items-center justify-center">
            <span
              className="material-symbols-outlined text-primary-container"
              style={{ fontSize: '52px', lineHeight: 1, fontVariationSettings: "'FILL' 1" }}
            >
              filter_vintage
            </span>
          </div>
        </div>

        {/* Greeting */}
        <div className="space-y-2 mb-12">
          <h1 className="font-display text-display text-tertiary">Hare Krishna</h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">Track your sadhana, stay consistent.</p>
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-4">

          {/* Google Button — same redirect action as <GoogleButton /> */}
          <button
            onClick={handleGoogleLogin}
            className="w-full saffron-gradient h-14 rounded-full flex items-center justify-center gap-3 text-white font-label-md shadow-[0px_10px_30px_rgba(245,130,32,0.2)] hover:opacity-90 active:scale-95 transition-all"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#ffffff"></path>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#ffffff"></path>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#ffffff"></path>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#ffffff"></path>
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="flex items-center gap-4 py-4">
            <div className="flex-1 h-[1px] bg-hairline"></div>
            <span className="text-outline font-label-sm uppercase tracking-widest">or</span>
            <div className="flex-1 h-[1px] bg-hairline"></div>
          </div>

          {/* Email Button — same navigation as before */}
          <button
            onClick={() => navigate('/email-login')}
            className="w-full bg-surface-container-lowest h-14 rounded-full flex items-center justify-center gap-3 text-tertiary font-label-md border border-hairline hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-tertiary">mail</span>
            <span>Login with Email</span>
          </button>
        </div>

        {/* Footer */}
        <footer className="mt-20">
          <p className="font-label-sm text-outline flex items-center gap-2">
            <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
            A sanctuary for your daily discipline
          </p>
        </footer>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full shadow-[0px_10px_30px_rgba(42,30,22,0.12)] flex items-center gap-3 border ${toast.type === 'error'
                ? 'bg-error-container border-tertiary-container text-on-error-container'
                : 'bg-secondary-fixed border-hairline text-on-secondary-container'
              }`}
          >
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {toast.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="font-label-md whitespace-nowrap">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

export default Login;
