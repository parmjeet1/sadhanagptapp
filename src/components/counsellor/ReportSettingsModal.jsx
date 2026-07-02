import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { postRequest, getRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

const ReportSettingsModal = ({ isOpen, onClose, userDetails, showToast }) => {
  const [autoReportStatus, setAutoReportStatus] = useState(1);
  const [reportFrequencyDays, setReportFrequencyDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(false);

  // New States for Activity Reminders
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDays, setReminderDays] = useState(3);

  // Fetch the latest parameters from the Profile API whenever the Gear Icon is clicked
  useEffect(() => {
    if (isOpen && userDetails?.user_id) {
      getRequest('/counslor-user-profile', { user_id: userDetails.user_id }, (response) => {
        const res = response?.data;
        if (res?.code === 200 || res?.status === 1 || res?.success) {
          const profile = res.data?.user || {};
          setAutoReportStatus(profile.auto_report_status === 1);
          setReportFrequencyDays(profile.report_frequency_days || 7);
          setReminderEnabled(
            profile.reminder_enabled === 1 || profile.reminder_enabled === true ||
            profile.reminder_status === 1 || profile.reminder_status === true
          );
          setReminderDays(profile.reminder_days || 3);
        }
      });
    }
  }, [isOpen, userDetails]);

  // Push Notification Subscription Check
  useEffect(() => {
    const checkSubscription = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setIsPushEnabled(true); // hide if not supported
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

    if (userDetails?.user_id && isOpen) {
      checkSubscription();
    }
  }, [userDetails?.user_id, isOpen]);

  const handleToggleActivityReminders = async () => {
    const turningOn = !reminderEnabled;
    if (turningOn) {
      setReminderEnabled(true);
      postRequest('/update-reminder-preferences', {
        user_id: userDetails.user_id,
        reminder_enabled: true,
        reminder_days: reminderDays || 3
      }, (res) => {
        if (res.data?.status !== 1 && !res.data?.success && res.data?.code !== 200) {
          showToast('Failed to update reminder settings.', 'error');
          setReminderEnabled(false);
        }
      });
    } else {
      setReminderEnabled(false);
      postRequest('/update-reminder-preferences', {
        user_id: userDetails.user_id,
        reminder_enabled: false,
        reminder_days: reminderDays || 3
      }, (res) => {
        if (res.data?.status !== 1 && !res.data?.success && res.data?.code !== 200) {
          showToast('Failed to update reminder settings.', 'error');
          setReminderEnabled(true); // Revert on failure
        }
      });
    }
  };

  const handleEnablePushNotifications = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast('Push notifications are not supported by your browser.', 'error');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        showToast('Permission for notifications was denied', 'error');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      const publicVapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

      if (!publicVapidKey) {
        showToast('VAPID Public Key is missing in .env', 'error');
        return;
      }

      function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
          .replace(/\-/g, '+')
          .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
          outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicVapidKey)
      });

      // Send to backend
      postRequest('/notifications-subscribe', {
        user_id: userDetails.user_id,
        subscription: subscription
      }, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === 'success' || response.data?.status === 1) {
          showToast('Push notifications enabled!', 'success');
          setIsPushEnabled(true);
          setReminderEnabled(true); // Sync the toggle visually
        } else {
          showToast(message || 'Failed to save subscription.', 'error');
        }
      });

    } catch (error) {
      console.error(error);
      showToast('Error enabling push notifications', 'error');
    }
  };

  const handleSave = () => {
    setIsSubmitting(true);

    const emailPayload = {
      user_id: userDetails.user_id,
      auto_report_status: autoReportStatus ? 1 : 0,
      report_frequency_days: Number(reportFrequencyDays)
    };

    const reminderPayload = {
      user_id: userDetails.user_id,
      reminder_enabled: reminderEnabled ? 1 : 0,
      reminder_days: reminderDays
    };

    Promise.all([
      new Promise(resolve => postRequest('/toggle-email-report', emailPayload, resolve)),
      new Promise(resolve => postRequest('/update-reminder-preferences', reminderPayload, resolve))
    ]).then(([emailRes, reminderRes]) => {
      setIsSubmitting(false);
      showToast("Settings updated successfully!", "success");
      onClose();
    }).catch(() => {
      setIsSubmitting(false);
      showToast("Failed to update settings.", "error");
    });
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 sm:p-0">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-sm"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, y: 100, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.95 }}
          className="relative w-full max-w-sm bg-surface-container-lowest border border-hairline rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-[0px_10px_30px_rgba(42,30,22,0.05)] flex flex-col"
        >
          {/* Drag Handle */}
          <div className="w-full pt-3 pb-1 flex justify-center">
            <div className="w-10 h-1.5 bg-outline-variant rounded-full"></div>
          </div>

          {/* Header */}
          <div className="px-6 pt-3 pb-4 flex items-center justify-between z-10">
            <h2 className="text-[22px] font-serif-header font-bold text-tertiary tracking-tight">Report Settings</h2>
            <button
              onClick={onClose}
              className="w-9 h-9 -mr-1 flex items-center justify-center bg-surface-container-low border border-hairline hover:bg-surface-variant text-outline hover:text-tertiary rounded-full transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="px-6 pb-6 flex flex-col gap-5">

            {/* Push Notifications Enable Banner */}
            {!isPushEnabled && (
              <div className="saffron-gradient rounded-2xl p-4 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] text-white mb-1">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px] text-white">notifications_active</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-[15px] mb-0.5">Enable Reminders</h3>
                    <p className="text-white/80 text-[12px] leading-tight">Get push notifications for mentee updates.</p>
                  </div>
                  <button
                    onClick={handleEnablePushNotifications}
                    className="bg-white text-tertiary font-bold px-4 py-2 rounded-full text-[12px] shadow-sm active:scale-95 transition-all whitespace-nowrap"
                  >
                    Allow
                  </button>
                </div>
              </div>
            )}

            {/* Activity Reminders Area - ONLY VISIBLE IF PUSH IS ENABLED */}
            {isPushEnabled && (
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-tertiary font-bold">Activity Reminders</h3>
                    <p className="text-sm text-outline">Get notified if you miss Sadhana</p>
                  </div>
                  <button
                    type="button"
                    className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${reminderEnabled ? 'bg-primary-container' : 'bg-surface-variant'}`}
                    onClick={handleToggleActivityReminders}
                  >
                    <span className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${reminderEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {/* Reminder Days Selector Area */}
                <AnimatePresence>
                  {reminderEnabled && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center justify-between mt-4">
                        <p className="text-tertiary font-bold text-[13px]">Remind me after missing</p>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center bg-surface-container-low rounded-xl border border-hairline focus-within:ring-2 focus-within:ring-primary-container/30 overflow-hidden">
                            <button
                              onClick={() => reminderDays > 1 && setReminderDays(reminderDays - 1)}
                              className="w-8 h-8 flex items-center justify-center text-outline hover:text-primary-container hover:bg-surface-variant transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">remove</span>
                            </button>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              value={reminderDays}
                              onChange={(e) => {
                                if (e.target.value === '') {
                                  setReminderDays('');
                                  return;
                                }
                                const val = parseInt(e.target.value);
                                if (!isNaN(val) && val > 0 && val <= 10) setReminderDays(val);
                              }}
                              onBlur={() => {
                                if (reminderDays === '') setReminderDays(3);
                              }}
                              className="w-10 text-center bg-transparent text-on-surface font-black text-[13px] outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                              onClick={() => reminderDays < 10 && setReminderDays(reminderDays + 1)}
                              className="w-8 h-8 flex items-center justify-center text-outline hover:text-primary-container hover:bg-surface-variant transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">add</span>
                            </button>
                          </div>
                          <span className="text-[13px] font-bold text-outline">days</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="h-px w-full bg-hairline my-4"></div>
              </div>
            )}

            {/* Toggle Switch Area */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-tertiary font-bold">Email Reports</h3>
                <p className="text-sm text-outline">Receive automated CSV mentee logs</p>
              </div>
              <button
                type="button"
                className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${autoReportStatus ? 'bg-primary-container' : 'bg-surface-variant'}`}
                onClick={() => setAutoReportStatus(prev => !prev)}
              >
                <span className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${autoReportStatus ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Frequency Selector Area */}
            <div className={`transition-opacity duration-300 ${!autoReportStatus ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-label-sm text-outline uppercase tracking-wider font-bold">Report Frequency</label>
                <span className="bg-primary-container/15 text-primary-container text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
                  Active: {reportFrequencyDays} Days
                </span>
              </div>
              <select
                value={reportFrequencyDays}
                onChange={(e) => setReportFrequencyDays(e.target.value)}
                className="w-full bg-surface-container-low border border-hairline text-on-surface text-sm rounded-xl focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container block p-3 font-medium outline-none transition-all"
              >
                <option value={3}>Every 3 Days</option>
                <option value={7}>Weekly (Every 7 Days)</option>
                <option value={14}>Bi-Weekly (Every 14 Days)</option>
                <option value={30}>Monthly (Every 30 Days)</option>
              </select>
              <p className="text-xs text-outline mt-2">
                This determines how many days backwards the PDF looks.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 mt-2">
              <button
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 bg-surface-container-lowest border border-hairline text-tertiary font-bold py-3.5 rounded-full transition-all active:scale-[0.98] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSubmitting}
                className="flex-[2] flex items-center justify-center gap-2 saffron-gradient text-white font-bold py-3.5 rounded-full shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-all active:scale-[0.98] disabled:opacity-70 disabled:active:scale-100"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-5 h-5 border-[2px] border-white border-t-transparent rounded-full animate-spin"></div>
                    Saving Settings...
                  </>
                ) : (
                  'Save Settings'
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ReportSettingsModal;
