import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { postRequest } from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';

const EmailLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('enterEmail'); // 'enterEmail' | 'enterOtp'
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  const handleSendOtp = async () => {
    if (!email || !email.includes('@')) {
      showToast('Please enter a valid email.', 'error');
      return;
    }
    setLoading(true);
    try {
      const response = await postRequest('send-email-otp', { email }, (res) => res);
      const data = response?.data;
      if (data?.status === 1) {
        showToast(data.message || 'OTP sent to your email.', 'success');
        setStep('enterOtp');
      } else {
        const errorMsg = Array.isArray(data?.message) ? data.message[0] : (data?.message || 'Failed to send OTP.');
        showToast(errorMsg, 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('An error occurred. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 4) {
      showToast('Please enter a valid OTP.', 'error');
      return;
    }
    setLoading(true);
    try {
      const response = await postRequest('verify-email-otp', { email, otp }, (res) => res);
      const data = response?.data;
      if (data?.status === 1) {
        const userDetails = data?.data || {};
        localStorage.setItem('user_details', JSON.stringify(userDetails));
        showToast('Logged in successfully!', 'success');

        if (userDetails.user_type) {
          navigate(`/${userDetails.user_type}/dashboard`);
        } else {
          navigate('/onboarding');
        }
      } else {
        const errorMsg = Array.isArray(data?.message) ? data.message[0] : (data?.message || 'Invalid OTP.');
        showToast(errorMsg, 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('An error occurred during verification.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-background p-gutter overflow-hidden">
      {/* Subtle golden hour glow */}
      <div className="fixed inset-0 golden-glow pointer-events-none"></div>

      <main className="w-full max-w-[420px] z-10 flex flex-col items-center">
        {/* Brand Header */}
        <div className="text-center mb-10 space-y-2">
          <div className="w-20 h-20 mx-auto mb-4 relative flex items-center justify-center">
            <div className="absolute inset-0 bg-primary-container/20 rounded-full blur-xl"></div>
            <div className="w-16 h-16 rounded-full border-2 border-outline-variant flex items-center justify-center bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>temple_hindu</span>
            </div>
          </div>
          <h1 className="font-display text-display text-on-surface">SadhanaGPT</h1>
          <p className="font-headline-md text-headline-md text-on-surface-variant italic opacity-80">Hare Krishna</p>
        </div>

        {/* Auth Card */}
        <div className="w-full bg-surface-container-lowest rounded-xl border border-hairline p-8 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] relative overflow-hidden">
          <AnimatePresence mode="wait">
            {step === 'enterEmail' ? (
              <motion.div
                key="email"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex flex-col gap-6"
              >
                <div className="space-y-2">
                  <label className="font-label-md text-label-md text-outline px-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="bhakta@sadhana.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full h-14 bg-surface-container-low border-none rounded-xl px-4 font-body-md text-body-md text-on-surface focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-outline-variant"
                    disabled={loading}
                  />
                </div>
                <button
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full saffron-gradient h-14 rounded-full font-label-md text-label-md text-white shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-70 disabled:active:scale-100"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      Receive OTP
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </>
                  )}
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="otp"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex flex-col gap-6"
              >
                <div className="text-center space-y-1">
                  <p className="font-body-md text-body-md text-on-surface-variant">OTP sent to</p>
                  <p className="font-label-md text-label-md text-primary font-semibold underline decoration-primary-container underline-offset-4">{email}</p>
                </div>
                <div className="py-4">
                  <input
                    type="text"
                    placeholder="0 0 0 0 0 0"
                    value={otp}
                    onChange={e => setOtp(e.target.value)}
                    maxLength={6}
                    className="w-full text-center tracking-[1em] font-display text-display border-b-2 border-hairline bg-transparent focus:outline-none focus:border-primary transition-all placeholder:text-outline-variant/30"
                    disabled={loading}
                  />
                </div>
                <div className="space-y-4">
                  <button
                    onClick={handleVerifyOtp}
                    disabled={loading}
                    className="w-full saffron-gradient h-14 rounded-full font-label-md text-label-md text-white shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-70 disabled:active:scale-100"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Verifying...</span>
                      </>
                    ) : 'Verify & Login'}
                  </button>
                  <button
                    onClick={() => setStep('enterEmail')}
                    className="w-full text-center font-label-sm text-label-sm text-outline hover:text-primary transition-colors"
                  >
                    Use a different email
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Secondary Login Options */}
        <div className="mt-10 flex flex-col items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-3 px-6 py-3 rounded-full bg-surface-variant/50 hover:bg-surface-variant border border-outline-variant/30 transition-all"
          >
            <span className="material-symbols-outlined text-primary text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>arrow_back</span>
            <span className="font-label-md text-label-md text-on-surface-variant">Back to Google login</span>
          </button>
          <p className="font-label-sm text-label-sm text-outline opacity-60">Seek discipline, find peace.</p>
        </div>
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 p-4 rounded-xl shadow-lg border w-[calc(100%-48px)] max-w-sm ${
              toast.type === 'error'
                ? 'bg-[#FBE9E7] border-[#FFCCBC]'
                : 'bg-[#E8F5E9] border-[#C8E6C9]'
            }`}
          >
            <div className={`text-white rounded-full p-1 flex items-center justify-center flex-shrink-0 ${toast.type === 'error' ? 'bg-[#D84315]' : 'bg-[#2E7D32]'}`}>
              {toast.type === 'error' ? (
                <span className="material-symbols-outlined text-lg">priority_high</span>
              ) : (
                <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>eco</span>
              )}
            </div>
            <p className={`font-body-md text-body-md ${toast.type === 'error' ? 'text-[#BF360C]' : 'text-[#1B5E20]'}`}>{toast.message}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EmailLogin;
