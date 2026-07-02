import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ActivityCard from '../../components/shared/ActivityCard';
import NotificationsPanel from '../../components/shared/NotificationsPanel';
import CounsellorBottomNavigation from '../../components/counsellor/CounsellorBottomNavigation';
import NewActivityModal from '../../components/shared/NewActivityModal';
import EditActivityModal from '../../components/shared/EditActivityModal';
import { getRequest, postRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

// Dummy data for notifications (Shared temporarily until context/API is built)
const dummyNotifications = [

];

// Helper to map activity names to a Material Symbol icon name (Stitch design)
const getActivityIconName = (name) => {
  if (!name) return 'self_improvement';
  const nameLower = name.toLowerCase();
  if (nameLower.includes('chanting') || nameLower.includes('japa')) return 'vibration';
  if (nameLower.includes('reading') || nameLower.includes('scripture')) return 'auto_stories';
  if (nameLower.includes('lecture') || nameLower.includes('hearing')) return 'headphones';
  if (nameLower.includes('wake')) return 'wb_sunny';
  if (nameLower.includes('sleep') || nameLower.includes('rest')) return 'bedtime';
  return 'self_improvement';
};

// Helper to map activity names/ids to icons (Material Symbol span for the Stitch design)
const getActivityIcon = (name) => (
  <span className="material-symbols-outlined">{getActivityIconName(name)}</span>
);

// Icon chip styling cycles through the Stitch design palette.
// ActivityCard renders the chip via inline backgroundColor/color, so map the
// design-system tokens (bg-primary-fixed/tertiary-fixed/secondary-fixed/primary-fixed-dim/indigo-50)
// to their hex equivalents while keeping ActivityCard's prop contract intact.
const getColors = (index) => {
  const palettes = [
    { bg: '#ffdcc6', text: '#964900', bar: '#f58220' }, // primary-fixed / primary
    { bg: '#ffdad7', text: '#9b423f', bar: '#9b423f' }, // tertiary-fixed / tertiary
    { bg: '#ffdead', text: '#7e5703', bar: '#7e5703' }, // secondary-fixed / secondary
    { bg: '#ffb786', text: '#964900', bar: '#964900' }, // primary-fixed-dim / primary
    { bg: '#eef2ff', text: '#4338ca', bar: '#4338ca' }, // indigo-50 / indigo-700
  ];
  return palettes[index % palettes.length];
};

const CounsellorDashboard = () => {
  const { userDetails } = useOutletContext();
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [dates, setDates] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [isEditActivityOpen, setIsEditActivityOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(true); // Default true to avoid flash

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
              // DB deleted it, force unsubscribe on browser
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

  const [toastState, setToastState] = useState({ show: false, message: '', type: 'success' });
  const showToast = (message, type = 'success') => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToastState({ show: true, message: msg, type });
    setTimeout(() => setToastState(prev => ({ ...prev, show: false })), 4000);
  };

  const toast = {
    success: (msg) => showToast(msg, 'success'),
    error: (msg) => showToast(msg, 'error')
  };

  const dateContainerRef = useRef(null);
  const hasScrolledRef = useRef(false);

  const fetchDailyReport = async (dateObj, currentActivities) => {
    const resolveActivities = currentActivities || activities;
    if (!resolveActivities || resolveActivities.length === 0) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest('/report-as-per-date', payload, (response) => {
        const res = response.data;
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          setActivities(prev => prev.map(act => {
            const report = reports.find(r => String(r.activity_id) === String(act.id));
            const count = report ? report.count : 0;

            const isTimeType = act.type === 'TIME' || act.type === 'time';
            const target = act.target || (isTimeType ? '05:00 AM' : 10);
            const isBoolean = act.type === 'YES/NO' || act.type === 'boolean';

            let newProgress = '';
            let newStatus = 'Pending';

            if (isBoolean) {
              newProgress = '';
              newStatus = count > 0 ? 'Completed' : 'Pending';
            } else if (isTimeType) {
              // Return 'actual / target', so the slider receives '5:00 AM / 08:00 AM'
              newProgress = `${count || '00:00 AM'} / ${target}`;
              newStatus = count ? 'Completed' : 'Pending'; // Time activities are complete if they have any logged time
            } else {
              newProgress = `${count} / ${target}`;
              newStatus = count >= target ? 'Completed' : 'Pending';
            }

            return { ...act, progress: newProgress, status: newStatus };
          }));
        } else {
          // No reports for this day or API failed, reset all counts to 0
          setActivities(prev => prev.map(act => {
            const isTimeType = act.type === 'TIME' || act.type === 'time';
            const target = act.target || (isTimeType ? '05:00 AM' : 10);
            const isBoolean = act.type === 'YES/NO' || act.type === 'boolean';
            return {
              ...act,
              progress: isBoolean ? '' : (isTimeType ? `0 / ${target}` : `0 / ${target}`),
              status: 'Pending'
            };
          }));
        }
        setIsLoading(false);
      });
    } catch (e) {
      console.error(e);
      setIsLoading(false);
    }
  };

  // 1. Fetch activities from API

  const fetchActivities = async () => {
    try {
      const user_id = userDetails?.user_id;
      if (!user_id) {
        setIsLoading(false);
        return;
      }

      getRequest('/activity-list', { user_id }, (response) => {
        const { message, type } = processResponse(response.data);
        const res = response.data;
        if (type !== 'success') {
          toast.error(message);
          setIsLoading(false);
          return;
        }

        const acctvtines_list = res?.data?.all_activities;

        if (Array.isArray(acctvtines_list) && acctvtines_list.length > 0) {
          const transformed = acctvtines_list.map((act, index) => {
            const colors = getColors(index);
            const typeMap = { 'numb': 'COUNT', 'min': 'DURATION', 'time': 'TIME', 'boolean': 'YES/NO', 'yes_no': 'YES/NO' };

            return {
              id: act.activity_id,
              title: act.name,
              type: typeMap[act.activity_type] || 'COUNT',
              progress: act.activity_type === 'time' ? `0 / ${act.target || '05:00'}` : `0 / ${act.target || 10}`,
              status: 'Pending',
              iconBgColor: colors.bg,
              iconColor: colors.text,
              barColor: colors.bar,
              iconSvg: getActivityIcon(act.name),
              unit: act.unit,
              description: act.description,
              target: act.target,
              visibility: act.status
            };
          });

          setActivities(transformed);

          // Fetch progress for currently active date
          setDates(prevDates => {
            const activeDateObj = prevDates.find(d => d.active)?.fullDate || new Date();
            fetchDailyReport(activeDateObj, transformed);
            return prevDates;
          });
        } else {
          setIsLoading(false);
        }
      });

    } catch (error) {
      console.error("Fetch Activities Error:", error);
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchActivities();
  }, []);
  // 2. Generate dates logic...
  // Generate the last 30 days starting with 30 days ago, ending at Today
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    // Ascend from -29 to 0 so the array is chronological (Today is last)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      generatedDates.push({
        id: `date-${i}`,
        day: days[d.getDay()],
        date: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: d,
        active: i === 0 // Today is active by default
      });
    }
    setDates(generatedDates);
  }, []);

  // Auto-scroll to the right so "Today" is visible on mount
  useEffect(() => {
    if (dates.length > 0 && !hasScrolledRef.current && dateContainerRef.current) {
      dateContainerRef.current.scrollLeft = dateContainerRef.current.scrollWidth;
      hasScrolledRef.current = true;
    }
  }, [dates]);

  const handleProgressUpdate = (id, newProps) => {
    setActivities(prev => prev.map(act => act.id === id ? { ...act, ...newProps } : act));
  };

  const handleDateSelect = (id) => {
    setDates(prev => {
      const newDates = prev.map(d => ({ ...d, active: d.id === id }));
      const selected = newDates.find(d => d.active);
      if (selected) {
        fetchDailyReport(selected.fullDate);
      }
      return newDates;
    });
  };

  const handleEditClick = (activity) => {
    setActivityToEdit(activity);
    setIsEditActivityOpen(true);
  };

  const handleSaveActivity = async (updatedActivityData) => {
    try {
      let unit = 'count';
      let activityType = 'numb';

      switch (updatedActivityData.trackingType) {
        case 'Count': unit = 'rounds'; activityType = 'numb'; break;
        case 'Duration': unit = 'min'; activityType = 'min'; break;
        case 'Time': unit = 'time'; activityType = 'time'; break;
        case 'Yes/No': unit = 'boolean'; activityType = 'yes_no'; break;
      }

      const payload = {
        activity_id: updatedActivityData.id,
        user_id: userDetails.user_id,
        name: updatedActivityData.name,
        target: activityType === 'yes_no' ? 0 : (updatedActivityData.target ? (activityType === 'time' ? updatedActivityData.target : Number(updatedActivityData.target)) : null),
        unit: unit,
        activity_type: activityType,
        status: updatedActivityData.status || '0'
      };

      const response = await new Promise((resolve) => {
        postRequest('/edit-acitivity', payload, resolve);
      });

      const { message, type } = processResponse(response.data);
      const res = response.data;

      if (type === 'success') {
        toast.success(message);
        setTimeout(() => {
          fetchActivities();
          setIsEditActivityOpen(false);
          navigate('/counsellor/dashboard');
        }, 1000);
      } else {
        toast.error(message);
      }

    } catch (error) {
      console.error("Error editing activity:", error);
      toast.error(error.message || "Failed to edit activity");
    }
  };

  const handleDeleteActivity = async (id) => {
    if (!window.confirm("Are you sure you want to delete this activity?")) return;

    try {
      const payload = {
        activity_id: id,
        user_id: userDetails.user_id
      };

      const response = await new Promise((resolve) => {
        postRequest('/delete-acitivity', payload, resolve);
      });

      const { message, type } = processResponse(response.data);
      const res = response.data;

      if (type === 'success') {
        setActivities(prev => prev.filter(act => act.id !== id));
        setIsEditActivityOpen(false);
        toast.success(message);
      } else {
        toast.error(message);
      }
    } catch (error) {
      console.error("Error deleting activity:", error);
      toast.error(error.message);
    }
  };

  const handleEnablePushNotifications = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      toast.error('Push notifications are not supported by your browser.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('Permission for notifications was denied');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('Service Worker registered');

      // Get the VAPID key from your .env file
      const publicVapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

      if (!publicVapidKey) {
        toast.error('VAPID Public Key is missing in .env');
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
          toast.success('Push notifications enabled!');
          setIsPushEnabled(true);
        } else {
          toast.error(message || 'Failed to save subscription.');
        }
      });

    } catch (error) {
      console.error(error);
      toast.error('Error enabling push notifications');
    }
  };

  const greetingName = userDetails?.name || userDetails?.first_name || 'Devotee';

  return (
    <div className="bg-background min-h-screen pb-28 relative overflow-x-hidden">

      {/* Atmosphere */}
      <div className="golden-glow fixed inset-0 pointer-events-none z-0"></div>

      {/* Top App Bar */}
      <header className="app-fixed sticky top-0 w-full z-50 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <h1 className="font-serif-header text-headline-md-mobile text-tertiary">My Sadhana</h1>
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/counsellor/personal-analytics')}
            className="transition-opacity duration-200 hover:opacity-80"
            title="My Personal Analytics"
          >
            <span className="material-symbols-outlined text-primary text-2xl">insights</span>
          </button>
          <button
            onClick={() => setShowNotifications(true)}
            className="relative transition-opacity duration-200 hover:opacity-80"
          >
            <span className="material-symbols-outlined text-primary text-2xl">notifications</span>
            {/* Notification dot badge */}
            <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-secondary border-2 border-surface rounded-full"></span>
          </button>
        </div>
      </header>

      <main className="relative z-10 px-gutter pt-6">

        {/* Hero Greeting */}
        <section className="mb-8">
          <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface-variant italic">Hari Bol, {greetingName}</h2>
          <p className="font-body-md text-body-md text-outline">May your focus today be as steady as a flame.</p>
        </section>

        {/* 30-Day Date Strip */}
        <section className="mb-10 -mx-gutter px-gutter overflow-hidden">
          <div
            ref={dateContainerRef}
            className="flex gap-3 overflow-x-auto hide-scrollbar scroll-smooth py-2"
          >
            {dates.map((item) => (
              <button
                key={item.id}
                onClick={() => handleDateSelect(item.id)}
                className={`flex-shrink-0 flex flex-col items-center justify-center select-none transition-all ${item.active
                  ? 'w-14 h-20 rounded-full bg-gradient-to-b from-primary-container to-secondary-container shadow-[0px_10px_30px_rgba(150,73,0,0.15)] text-white scale-110 mx-1'
                  : 'w-12 h-16 rounded-full bg-surface-container-lowest border border-hairline text-on-surface'
                  }`}
              >
                {item.active ? (
                  <>
                    <span className="font-label-md text-label-md uppercase tracking-wider">Today</span>
                    <span className="font-headline-md text-headline-md font-extrabold leading-none">{item.date}</span>
                  </>
                ) : (
                  <>
                    <span className="font-label-sm text-label-sm">{item.day.charAt(0) + item.day.slice(1).toLowerCase()}</span>
                    <span className="font-body-lg text-body-lg font-bold">{item.date}</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Push Notification Enable Banner */}
        {!isPushEnabled && (
          <section className="mb-8 -mt-4">
            <div className="bg-surface-container-lowest border border-hairline shadow-[0px_10px_30px_rgba(42,30,22,0.05)] rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary">notifications_active</span>
                </div>
                <div>
                  <p className="font-headline-md text-body-md font-semibold text-on-surface leading-tight">Enable Reminders</p>
                  <p className="font-body-md text-label-sm text-outline">Get push notifications</p>
                </div>
              </div>
              <button
                onClick={handleEnablePushNotifications}
                className="px-4 py-2 rounded-full bg-gradient-to-br from-primary-container to-secondary-container text-white font-label-sm text-label-sm shadow-[0px_10px_30px_rgba(245,130,32,0.2)] active:scale-95 transition-transform"
              >
                Allow
              </button>
            </div>
          </section>
        )}

        {/* Sadhana Activities */}
        <section className="space-y-card-gap">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center pt-10 gap-3">
              <div className="w-8 h-8 border-4 border-primary-container border-t-transparent rounded-full animate-spin"></div>
              <p className="font-body-md text-body-md text-outline">Loading activities...</p>
            </div>
          ) : activities.length > 0 ? (
            activities.map((act) => {
              const activeDateObj = dates.find(d => d.active)?.fullDate || new Date();
              const yyyy = activeDateObj.getFullYear();
              const mm = String(activeDateObj.getMonth() + 1).padStart(2, '0');
              const dd = String(activeDateObj.getDate()).padStart(2, '0');
              const formattedDate = `${yyyy}-${mm}-${dd}`;

              return (
                <ActivityCard
                  key={act.id}
                  activity={act}
                  onProgressUpdate={handleProgressUpdate}
                  onEdit={handleEditClick}
                  selectedDate={formattedDate}
                />
              );
            })
          ) : (
            <div className="text-center pt-10">
              <p className="font-headline-md text-headline-md text-on-surface">No activities found</p>
              <p className="font-body-md text-body-md text-outline">Tap the + button to add one</p>
            </div>
          )}
        </section>
      </main>

      <NotificationsPanel
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
      />

      <NewActivityModal
        isOpen={isNewActivityOpen}
        onClose={() => setIsNewActivityOpen(false)}
        onSave={async (activityData) => {
          try {
            const userDetails = JSON.parse(localStorage.getItem('user_details') || '{}');

            let unit = 'count';
            let activityType = 'numb';

            switch (activityData.trackingType) {
              case 'Count': unit = 'rounds'; activityType = 'numb'; break;
              case 'Duration': unit = 'min'; activityType = 'min'; break;
              case 'Time': unit = 'time'; activityType = 'time'; break;
              case 'Yes/No': unit = 'boolean'; activityType = 'yes_no'; break;
            }

            const payload = {
              user_id: userDetails.user_id,
              name: activityData.name,
              target: activityType === 'yes_no' ? 0 : (activityData.target ? (activityType === 'time' ? activityData.target : Number(activityData.target)) : null),
              unit: unit,
              activity_type: activityType,
              status: activityData.status || '0'
            };

            postRequest('/add-acitivity', payload, (response) => {
              const { message, type } = processResponse(response?.data);
              if (type === 'success') {
                toast.success(message);
                setTimeout(() => {
                  fetchActivities();
                  setIsNewActivityOpen(false);
                  navigate('/counsellor/dashboard');
                }, 1000);
              } else {
                toast.error(message);
              }
            });



          } catch (error) {
            console.error("Error creating activity:", error);
            toast.error(error.message || "Failed to create activity");
          }
        }}
      />

      <EditActivityModal
        isOpen={isEditActivityOpen}
        onClose={() => setIsEditActivityOpen(false)}
        activityToEdit={activityToEdit}
        onSave={handleSaveActivity}
        onDelete={handleDeleteActivity}
      />

      {/* Floating Action Button (FAB) */}
      <button
        onClick={() => setIsNewActivityOpen(true)}
        className="app-fixed fixed bottom-24 right-6 w-16 h-16 rounded-full bg-gradient-to-br from-primary-container to-secondary-container text-white shadow-2xl flex items-center justify-center z-40 transition-transform active:scale-90"
      >
        <span className="material-symbols-outlined text-4xl">add</span>
      </button>

      {/* Reusable Bottom Navigation */}
      <CounsellorBottomNavigation />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastState.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border w-max max-w-[90%] ${toastState.type === 'error'
              ? 'bg-error-container border-error/20 text-on-error-container'
              : 'bg-[#E8F5E9] border-[#2E7D32]/20 text-[#2E7D32]'
              }`}
          >
            <span className="material-symbols-outlined text-xl flex-shrink-0">
              {toastState.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="font-label-md text-label-md truncate">{toastState.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CounsellorDashboard;
