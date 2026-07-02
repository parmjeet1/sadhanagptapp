import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useOutletContext } from 'react-router-dom';
import CounsellorBottomNavigation from '../../components/counsellor/CounsellorBottomNavigation';
import AddMentorModal from '../../components/shared/AddMentorModal';
import EditPersonalInfoModal from '../../components/shared/EditPersonalInfoModal';
import { getRequest, postRequest } from '../../services/api';


const CounsellorProfile = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [isAddMentorOpen, setIsAddMentorOpen] = useState(false);
  const [isEditInfoOpen, setIsEditInfoOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  const [userInfo, setUserInfo] = useState({
    name: '',
    mobile: '',
    email: '',
    profile_image: '',
    reminder_enabled: false,
    reminder_days: 3
  });

  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  const handleSavePreferences = (enabled, days) => {
    setUserInfo(prev => ({ ...prev, reminder_enabled: enabled, reminder_days: days }));
    setIsSavingPreferences(true);

    const payload = {
      user_id: userDetails.user_id,
      reminder_enabled: enabled,
      reminder_days: days
    };

    postRequest('/update-reminder-preferences', payload, (response) => {
      setIsSavingPreferences(false);
      const res = response?.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast("Preferences saved!", "success");
      } else {
        showToast(res?.message || "Failed to save preferences", "error");
      }
    });
  };

  const [mentors, setMentors] = useState([]);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const [isPushEnabled, setIsPushEnabled] = useState(false);

  useEffect(() => {
    const checkSubscription = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setIsPushEnabled(true);
        return;
      }
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const browserSubscription = registration ? await registration.pushManager.getSubscription() : null;

        if (userDetails?.user_id) {
          getRequest('/check-push-status', { user_id: userDetails.user_id }, async (response) => {
            const backendHasSub = response.data?.isSubscribed;
            if (browserSubscription && !backendHasSub) {
              await browserSubscription.unsubscribe();
              setIsPushEnabled(false);
            } else if (browserSubscription && backendHasSub) {
              setIsPushEnabled(true);
            } else {
              setIsPushEnabled(false);
            }
          });
        } else {
          setIsPushEnabled(!!browserSubscription);
        }
      } catch (e) {
        setIsPushEnabled(false);
      }
    };

    if (userDetails?.user_id) {
      checkSubscription();
    }
  }, [userDetails?.user_id]);

  const handlePostFeedback = () => {
    if (!feedbackText.trim() || !userDetails?.user_id) return;
    setIsSubmittingFeedback(true);

    const payload = {
      user_id: userDetails.user_id,
      name: userInfo.name, // adding the name field
      message: feedbackText
    };

    postRequest('/app-feedback', payload, (response) => {
      setIsSubmittingFeedback(false);
      const res = response.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast("Feedback submitted successfully!", "success");
        setFeedbackText('');
      } else {
        showToast(res.message || "Failed to submit feedback", "error");
      }
    });
  };

  console.log("User details in CounsellorProfile:", userDetails);
  const fetchCounsellorProfile = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    getRequest('/counslor-user-profile', { user_id: userDetails.user_id }, (res) => {
      const resData = res?.data;
      console.log("Counsellor profile response:", resData);

      if (resData && resData.status === 1 && resData.data) {
        const profile = resData.data.user || {};
        setUserInfo({
          name: profile.name || '',
          mobile: profile.mobile || profile.phone || '',
          email: profile.email || '',
          profile_image: profile.profile || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop",
          reminder_enabled: profile.reminder_enabled === 1 || profile.reminder_enabled === true,
          reminder_days: profile.reminder_days || 3
        });

        if (Array.isArray(resData.data.mentors)) setMentors(resData.data.mentors);
      }

      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchCounsellorProfile();

    // Sync browser subscription with backend
    const syncSubscription = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const browserSubscription = registration ? await registration.pushManager.getSubscription() : null;

        if (userDetails?.user_id) {
          getRequest('/check-push-status', { user_id: userDetails.user_id }, async (response) => {
            const backendHasSub = response.data?.isSubscribed;
            if (browserSubscription && !backendHasSub) {
              await browserSubscription.unsubscribe();
              setUserInfo(prev => ({ ...prev, reminder_enabled: false }));
            }
          });
        }
      } catch (e) {
        console.error("Sync error:", e);
      }
    };
    syncSubscription();
  }, [userDetails]);

  const handleAddMentor = (counselorData) => {
    let newMentor;
    if (typeof counselorData === 'object' && counselorData !== null) {
      newMentor = {
        name: counselorData.name || 'Unknown Mentor',
        email: counselorData.email || '',
        temple: 'New Connection',
        avatar: counselorData.profile || `https://ui-avatars.com/api/?name=${encodeURIComponent(counselorData.name || 'Mentor')}&background=f97316&color=fff`
      };

      // Hit the API to add counsellor
      const payload = {
        user_id: userDetails.user_id,
        counsller_id: counselorData.user_id
      };

      postRequest('/add-counsllor', payload, (res) => {
        console.log("Add Counsellor Response:", res);
        if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
          showToast(res.message || "Mentor added successfully!");
          fetchCounsellorProfile();
        } else {
          showToast(res.message || "Failed to add mentor", "error");
        }
      });

    } else {
      const query = String(counselorData);
      newMentor = {
        name: query.includes('@') ? query.split('@')[0] : query,
        temple: 'New Connection',
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(query)}&background=f97316&color=fff`
      };
    }

    setMentors([...mentors, newMentor]);
    setIsAddMentorOpen(false);
  };

  const handleSaveInfo = (newInfo) => {
    // Update local state right away for snappy UI
    setUserInfo({ ...userInfo, ...newInfo });
    setIsEditInfoOpen(false);

    // Post to backend
    const payload = {
      user_id: userDetails.user_id,
      name: newInfo.name,
      mobile: newInfo.mobile
    };

    postRequest('/edit-profile', payload, (res) => {
      console.log("Edit profile response:", res);
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast(res.message || "CounsellorProfile updated successfully!");
        fetchCounsellorProfile();
      } else {
        showToast(res.message || "Failed to update profile", "error");
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md pb-32 relative overflow-x-hidden">
      <div className="paper-grain"></div>

      {/* Top App Bar */}
      <header className="sticky top-0 w-full z-40 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">person</span>
          <h1 className="font-headline-md text-headline-md-mobile text-tertiary">SadhanaGPT</h1>
        </div>
        <div className="flex gap-4">
          <span className="font-label-md text-label-sm text-outline uppercase tracking-widest">Profile</span>
        </div>
      </header>

      <main className="px-container-padding pt-8 max-w-2xl mx-auto relative">
        {/* Soft golden glow behind hero */}
        <div className="absolute top-0 left-0 w-full h-64 golden-glow pointer-events-none -z-10"></div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center pt-32 pb-32 gap-3">
            <div className="w-8 h-8 border-4 border-primary-container border-t-transparent rounded-full animate-spin"></div>
            <p className="text-outline font-medium">Loading profile...</p>
          </div>
        ) : (
          <div className="space-y-section-margin">
            {/* Profile Identity */}
            <section className="flex flex-col items-center space-y-4 pt-2">
              <div className="relative">
                <div className="w-32 h-32 rounded-full border-4 border-hairline ring-4 ring-secondary-container/30 shadow-[0px_10px_30px_rgba(42,30,22,0.15)] overflow-hidden bg-surface-container-lowest">
                  <img
                    src={userInfo.profile_image || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop"}
                    className="w-full h-full object-cover"
                    alt="Profile"
                  />
                </div>
              </div>
              <div className="text-center">
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-tertiary">{userInfo.name}</h2>
                <p className="text-label-md font-label-md text-outline uppercase tracking-widest mt-1">Counsellor</p>
              </div>
            </section>

            {/* Personal Info */}
            <section className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <span className="text-label-sm font-label-sm text-outline uppercase tracking-[0.2em]">Personal Info</span>
                <button
                  onClick={() => setIsEditInfoOpen(true)}
                  className="text-label-md text-label-sm font-semibold text-primary active:scale-95 transition-transform"
                >
                  Edit
                </button>
              </div>
              <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-secondary-fixed/60 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined">mail</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-label-sm text-outline uppercase tracking-widest">Email Address</p>
                    <p className="text-body-md text-on-surface font-medium truncate">{userInfo.email}</p>
                  </div>
                </div>

                <div className="w-full h-px bg-hairline/60"></div>

                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined">call</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-label-sm text-outline uppercase tracking-widest">Phone Number</p>
                    <p className="text-body-md text-on-surface font-medium">{userInfo.mobile}</p>
                  </div>
                </div>
              </div>
            </section>

            {/* My Mentors */}
            <section className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <span className="text-label-sm font-label-sm text-outline uppercase tracking-[0.2em]">My Mentors</span>
                <button
                  onClick={() => setIsAddMentorOpen(true)}
                  className="w-9 h-9 rounded-full bg-primary-container text-white flex items-center justify-center shadow-[0px_6px_16px_rgba(245,130,32,0.3)] hover:opacity-90 transition-all active:scale-95"
                >
                  <span className="material-symbols-outlined text-[20px]">add</span>
                </button>
              </div>
              <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] space-y-1">
                {mentors.length === 0 ? (
                  <p className="text-body-md text-outline text-center py-2">No mentors added yet.</p>
                ) : (
                  mentors.map((mentor, idx) => (
                    <motion.div
                      key={mentor.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="flex items-center gap-4 group cursor-pointer py-2 active:scale-[0.98] transition-transform"
                    >
                      <div className="w-12 h-12 rounded-full overflow-hidden border border-hairline shrink-0">
                        <img
                          src={mentor.avatar || mentor.profile_image || `https://ui-avatars.com/api/?name=${mentor.name}&background=f58220&color=fff`}
                          className="w-full h-full object-cover"
                          alt=""
                        />
                      </div>
                      <div className={`flex-1 min-w-0 pb-2 ${idx < mentors.length - 1 ? 'border-b border-hairline/50' : ''}`}>
                        <h4 className="text-body-md font-semibold text-on-surface truncate">{mentor.name}</h4>
                        <p className="text-label-sm text-outline truncate">{mentor.temple}</p>
                      </div>
                      <span className="material-symbols-outlined text-outline group-hover:translate-x-1 transition-transform">chevron_right</span>
                    </motion.div>
                  ))
                )}
              </div>
            </section>

            {/* Notification Preferences */}
            {isPushEnabled && (
              <section className="space-y-4">
                <span className="text-label-sm font-label-sm text-outline uppercase tracking-[0.2em] px-1 block">Daily Reminders</span>
                <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] flex flex-col gap-6">
                  <div className="flex items-center justify-between">
                    <div className="pr-4">
                      <h4 className="text-body-md font-semibold text-on-surface">Activity Reminders</h4>
                      <p className="text-label-sm text-outline mt-1">Get notified if you miss your Sadhana activities</p>
                    </div>
                    <button
                      onClick={() => {
                        const newEnabled = !userInfo.reminder_enabled;
                        handleSavePreferences(newEnabled, userInfo.reminder_days || 3);
                      }}
                      className={`w-12 h-6 rounded-full flex items-center transition-colors px-1 shrink-0 ${userInfo.reminder_enabled ? 'bg-primary-container' : 'bg-surface-variant'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${userInfo.reminder_enabled ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  <AnimatePresence>
                    {userInfo.reminder_enabled && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="h-px bg-hairline/60 w-full mb-6"></div>
                        <div className="flex items-center justify-between">
                          <p className="text-body-md text-on-surface-variant pr-4">Remind me after missing</p>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center rounded-xl border border-hairline overflow-hidden">
                              <button
                                onClick={() => userInfo.reminder_days > 1 && handleSavePreferences(userInfo.reminder_enabled, userInfo.reminder_days - 1)}
                                className="w-10 h-10 flex items-center justify-center text-primary hover:bg-primary-fixed-dim/20 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[20px]">remove</span>
                              </button>
                              <input
                                type="number"
                                min="1"
                                max="10"
                                value={userInfo.reminder_days}
                                onChange={(e) => {
                                  if (e.target.value === '') {
                                    setUserInfo(prev => ({ ...prev, reminder_days: '' }));
                                    return;
                                  }
                                  const val = parseInt(e.target.value);
                                  if (!isNaN(val) && val > 0 && val <= 10) handleSavePreferences(!!userInfo.reminder_enabled, val);
                                }}
                                onBlur={() => {
                                  if (userInfo.reminder_days === '' || userInfo.reminder_days < 1) {
                                    handleSavePreferences(!!userInfo.reminder_enabled, 3);
                                  }
                                }}
                                className="w-12 text-center bg-transparent text-primary font-headline-md text-headline-md outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                onClick={() => userInfo.reminder_days < 10 && handleSavePreferences(userInfo.reminder_enabled, userInfo.reminder_days + 1)}
                                className="w-10 h-10 flex items-center justify-center text-primary hover:bg-primary-fixed-dim/20 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[20px]">add</span>
                              </button>
                            </div>
                            <span className="text-label-sm text-outline">days</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>
            )}

            {/* App Feedback Section */}
            <section className="space-y-4">
              <span className="text-label-sm font-label-sm text-outline uppercase tracking-[0.2em] px-1 block">Share Feedback</span>
              <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] space-y-4">
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="How can we help your spiritual practice?"
                  className="w-full bg-surface-container-low border border-hairline text-on-surface text-body-md rounded-xl p-4 outline-none focus:border-primary-container transition-all resize-none h-24 placeholder:text-outline-variant"
                />
                <button
                  onClick={handlePostFeedback}
                  disabled={isSubmittingFeedback || !feedbackText.trim()}
                  className="w-full py-3 px-6 rounded-full saffron-gradient text-white font-label-md text-label-md flex items-center justify-center gap-2 shadow-[0px_10px_30px_rgba(245,130,32,0.2)] active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
                >
                  <span className="material-symbols-outlined text-[20px]">send</span>
                  {isSubmittingFeedback ? 'Posting...' : 'Submit Feedback'}
                </button>
              </div>
            </section>

            {/* Logout Section */}
            <section>
              <button
                onClick={() => {
                  localStorage.clear();
                  navigate('/');
                }}
                className="w-full py-4 rounded-full bg-error-container text-on-error-container font-label-md text-label-md flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <span className="material-symbols-outlined text-[20px]">logout</span>
                Logout Account
              </button>
            </section>
          </div>
        )}
      </main>

      <AddMentorModal
        isOpen={isAddMentorOpen}
        onClose={() => setIsAddMentorOpen(false)}
        onAdd={handleAddMentor}
      />

      <EditPersonalInfoModal
        isOpen={isEditInfoOpen}
        onClose={() => setIsEditInfoOpen(false)}
        userInfo={userInfo}
        onSave={handleSaveInfo}
      />

      <CounsellorBottomNavigation />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.15)] flex items-center gap-3 border ${toast.type === 'error'
                ? 'bg-error-container border-error/20 text-on-error-container'
                : 'bg-surface-container-lowest border-hairline text-primary'
              }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {toast.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="text-label-md text-label-sm font-semibold">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CounsellorProfile;
