import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useOutletContext } from 'react-router-dom';
import BottomNavigation from '../../components/student/BottomNavigation';
import AddMentorModal from '../../components/shared/AddMentorModal';
import EditPersonalInfoModal from '../../components/shared/EditPersonalInfoModal';
import { getRequest, postRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';


const Profile = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [isAddMentorOpen, setIsAddMentorOpen] = useState(false);
  const [isEditInfoOpen, setIsEditInfoOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message: message, type });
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
      const { message, type } = processResponse(response.data);
      if (type === 'success' || response.data?.status === 1) {
        showToast("Preferences saved!", "success");
      } else {
        showToast(message || "Failed to save preferences", "error");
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
      const { message, type } = processResponse(response.data);
      if (type === 'success' || response.data?.status === 1) {
        showToast("Feedback submitted successfully!", "success");
        setFeedbackText('');
      } else {
        showToast(message || "Failed to submit feedback", "error");
      }
    });
  };

  console.log("User details in Profile:", userDetails);
  const fetchProfile = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    getRequest('/user-profile', { user_id: userDetails.user_id }, (response) => {
      const res = response.data;
      const dataObj = res?.data || res;

      if (dataObj.user) {
        setUserInfo({
          name: dataObj.user.name || '',
          mobile: dataObj.user.mobile || dataObj.user.phone || '',
          email: dataObj.user.email || '',
          profile_image: dataObj.user.profile || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop",
          reminder_enabled: dataObj.user.reminder_enabled === 1 || dataObj.user.reminder_enabled === true,
          reminder_days: dataObj.user.reminder_days || 3
        });
      }

      if (Array.isArray(dataObj.mentors)) setMentors(dataObj.mentors);
      else if (dataObj.mentor && Array.isArray(dataObj.mentor)) setMentors(dataObj.mentor);

      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchProfile();
    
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

      postRequest('/add-counsllor', payload, (response) => {
        const { message, type } = processResponse(response.data);
        console.log("Add Counsellor Response:", response);

        if (type === 'success') {
          showToast(message);
          fetchProfile();
        } else {
          showToast(message, type);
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

    postRequest('/edit-profile', payload, (response) => {
      const { message, type } = processResponse(response.data);
      const res = response.data;
      if (type === 'success' && res.data) {
        showToast(message);
        fetchProfile();
      } else {
        showToast(message, type);
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md pb-28 relative overflow-x-hidden">
      {/* Top App Bar */}
      <header className="sticky top-0 w-full z-40 flex justify-between items-center px-4 py-2 bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">arrow_back</span>
          <h1 className="font-headline-md text-headline-md text-tertiary">SadhanaGPT</h1>
        </div>
        <div className="flex gap-4">
          <span className="material-symbols-outlined text-primary">notifications</span>
        </div>
      </header>

      <main className="px-6 pt-8 space-y-10 max-w-2xl mx-auto">

        {isLoading ? (
          <div className="flex flex-col items-center justify-center pt-32 pb-32 gap-3">
            <div className="w-8 h-8 border-4 border-primary-container border-t-transparent rounded-full animate-spin"></div>
            <p className="text-outline font-medium">Loading profile...</p>
          </div>
        ) : (
          <>
            {/* Hero Profile Section */}
            <section className="flex flex-col items-center space-y-4">
              <div className="relative">
                <div className="w-32 h-32 rounded-full border-4 border-secondary-container golden-glow shadow-[0px_10px_30px_rgba(42,30,22,0.15)] overflow-hidden bg-surface-container-lowest">
                  <img
                    src={userInfo.profile_image || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop"}
                    className="w-full h-full object-cover"
                    alt="Profile"
                  />
                </div>
                {/* Avatar edit pencil removed as per request */}
              </div>
              <div className="text-center">
                <h2 className="font-headline-lg text-headline-lg-mobile text-tertiary">{userInfo.name}</h2>
                <p className="text-label-md font-label-md text-outline uppercase tracking-widest mt-1">Nitya-Sadhaka</p>
              </div>
            </section>

            {/* Personal Info Card */}
            <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 space-y-4 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              <div className="flex items-center justify-between">
                <span className="text-label-sm text-outline uppercase tracking-[0.2em]">Personal Info</span>
                <button
                  onClick={() => setIsEditInfoOpen(true)}
                  className="text-label-sm font-semibold text-primary uppercase tracking-widest"
                >
                  Edit
                </button>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-secondary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined">mail</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-label-sm text-outline">Email Address</p>
                    <p className="text-body-md text-on-surface">{userInfo.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 pt-2">
                  <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined">call</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-label-sm text-outline">Phone Number</p>
                    <p className="text-body-md text-on-surface">{userInfo.mobile}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* My Mentors Card */}
            <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 space-y-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              <div className="flex justify-between items-center">
                <span className="text-label-sm text-outline uppercase tracking-[0.2em]">My Mentors</span>
                <button
                  onClick={() => setIsAddMentorOpen(true)}
                  className="w-8 h-8 rounded-full bg-primary-container text-white flex items-center justify-center shadow-md hover:opacity-90 transition-all active:scale-95"
                >
                  <span className="material-symbols-outlined text-[20px]">add</span>
                </button>
              </div>
              <div className="space-y-4">
                {mentors.map((mentor, idx) => (
                  <motion.div
                    key={mentor.name}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="flex items-center gap-4 group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full overflow-hidden border border-hairline shrink-0">
                      <img src={mentor.avatar || mentor.profile_image || `https://ui-avatars.com/api/?name=${mentor.name}&background=f58220&color=fff`} className="w-full h-full object-cover" alt="" />
                    </div>
                    <div className={`flex-1 pb-2 ${idx < mentors.length - 1 ? 'border-b border-hairline/50' : ''}`}>
                      <h4 className="text-body-md font-semibold text-on-surface">{mentor.name}</h4>
                      <p className="text-label-sm text-outline">{mentor.temple}</p>
                    </div>
                    <span className="material-symbols-outlined text-outline group-hover:translate-x-1 transition-transform">chevron_right</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Daily Reminders Card */}
            {isPushEnabled && (
            <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 space-y-6 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-label-sm text-outline uppercase tracking-[0.2em] block">Daily Reminders</span>
                  <p className="text-label-sm text-outline mt-1 normal-case tracking-normal">Get notified if you miss your Sadhana activities</p>
                </div>
                <button
                  onClick={() => {
                    const newEnabled = !userInfo.reminder_enabled;
                    handleSavePreferences(newEnabled, userInfo.reminder_days || 3);
                  }}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${userInfo.reminder_enabled ? 'bg-primary-container' : 'bg-surface-variant'}`}
                >
                  <div className={`absolute top-[2px] w-5 h-5 rounded-full bg-white border border-gray-300 shadow-sm transition-all ${userInfo.reminder_enabled ? 'left-[22px]' : 'left-[2px]'}`} />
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
                    <div className="flex flex-col space-y-3">
                      <p className="text-body-md text-on-surface-variant">Remind me to log my Sadhana for the past:</p>
                      <div className="flex items-center gap-6">
                        <button
                          onClick={() => userInfo.reminder_days > 1 && handleSavePreferences(userInfo.reminder_enabled, userInfo.reminder_days - 1)}
                          className="w-10 h-10 rounded-lg border border-hairline flex items-center justify-center text-primary active:bg-primary-fixed/30 transition-colors"
                        >
                          <span className="material-symbols-outlined">remove</span>
                        </button>
                        <div className="flex flex-col items-center min-w-[60px]">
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
                            className="w-14 text-center bg-transparent text-headline-md font-headline-md text-primary outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-label-sm text-outline">Days</span>
                        </div>
                        <button
                          onClick={() => userInfo.reminder_days < 10 && handleSavePreferences(!!userInfo.reminder_enabled, userInfo.reminder_days + 1)}
                          className="w-10 h-10 rounded-lg border border-hairline flex items-center justify-center text-primary active:bg-primary-fixed/30 transition-colors"
                        >
                          <span className="material-symbols-outlined">add</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            )}

            {/* Share Feedback Card */}
            <div className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 space-y-4 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              <span className="text-label-sm text-outline uppercase tracking-[0.2em]">Share Feedback</span>
              <div className="space-y-4">
                <textarea
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="How can we help your spiritual practice?"
                  className="w-full bg-surface-container-low border border-hairline p-4 text-body-md text-on-surface placeholder:text-outline-variant rounded-xl focus:ring-0 transition-all resize-none h-24 outline-none"
                />
                <button
                  onClick={handlePostFeedback}
                  disabled={isSubmittingFeedback || !feedbackText.trim()}
                  className="w-full py-3 px-6 rounded-full saffron-gradient text-white font-label-md text-label-md shadow-md hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
                >
                  {isSubmittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </div>

            {/* Logout Button */}
            <button
              onClick={() => {
                localStorage.clear();
                navigate('/');
              }}
              className="w-full py-4 rounded-xl bg-error-container/60 border border-tertiary/20 text-on-error-container font-label-md text-label-md flex items-center justify-center gap-2 hover:bg-error-container transition-colors"
            >
              <span className="material-symbols-outlined">logout</span>
              LOG OUT
            </button>
          </>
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

      <BottomNavigation />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border ${toast.type === 'error'
              ? 'bg-error-container border-tertiary/20 text-on-error-container'
              : 'bg-surface-container-lowest border-hairline text-primary'
              }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {toast.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="text-label-md font-label-md">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Profile;
