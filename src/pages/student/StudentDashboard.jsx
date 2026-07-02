import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ActivityCard from '../../components/shared/ActivityCard';
import NotificationsPanel from '../../components/shared/NotificationsPanel';
import BottomNavigation from '../../components/student/BottomNavigation';
import NewActivityModal from '../../components/shared/NewActivityModal';
import EditActivityModal from '../../components/shared/EditActivityModal';
import { getRequest, postRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

// Dummy data for notifications (Shared with Student view)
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

// Icon chip styling cycles through the Stitch design palette (chip bg + symbol color)
const getColors = (index) => {
  const palettes = [
    { chip: 'bg-primary-fixed', icon: 'text-primary' },
    { chip: 'bg-tertiary-fixed', icon: 'text-tertiary' },
    { chip: 'bg-secondary-fixed', icon: 'text-secondary' },
    { chip: 'bg-primary-fixed-dim', icon: 'text-primary' },
    { chip: 'bg-indigo-50', icon: 'text-indigo-700' },
  ];
  return palettes[index % palettes.length];
};

const StudentDashboard = () => {
  const { userDetails } = useOutletContext();
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [dates, setDates] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isNewActivityOpen, setIsNewActivityOpen] = useState(false);
  const [isEditActivityOpen, setIsEditActivityOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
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

  // Exact Match to Mentor Logic: fetchDailyReport inside fetchActivities chain
  const fetchDailyReport = async (dateObj, currentActivities) => {
    const resolveActivities = currentActivities || activities;
    if (!resolveActivities || !Array.isArray(resolveActivities) || resolveActivities.length === 0) {
      setIsLoading(false);
      return;
    }

    if (!userDetails?.user_id) return;

    try {
      setIsLoading(true);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const formattedDate = `${yyyy}-${mm}-${dd}`;

      const payload = { user_id: userDetails.user_id, activity_date: formattedDate };

      postRequest('/report-as-per-date', payload, (response) => {
        if (!response?.data) {
          setIsLoading(false);
          return;
        }
        const res = response.data;
        if (res?.data?.daily_reports && Array.isArray(res.data.daily_reports)) {
          const reports = res.data.daily_reports;
          setActivities(prev => (prev || []).map(act => {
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
          setActivities(prev => (prev || []).map(act => {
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
              iconChipClass: colors.chip,
              iconSymbolClass: colors.icon,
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
            const activeDateObj = prevDates?.find(d => d.active)?.fullDate || new Date();
            fetchDailyReport(activeDateObj, transformed);
            return prevDates;
          });
        } else {
          setActivities([]);
          setIsLoading(false);
        }
      });

    } catch (error) {
      console.error("Fetch Activities Error:", error);
      setIsLoading(false);
    }
  };

  const hasFetchedNotif = useRef(false);
  useEffect(() => {
    if (userDetails?.user_id && !hasFetchedNotif.current) {
      fetchActivities();

      // Initial notification check for badge
      hasFetchedNotif.current = true;
      getRequest('/student-notification-list', { user_id: userDetails.user_id, page_no: 1 }, (res) => {
        if (res.data?.status === 1) {
          const list = Array.isArray(res.data.data) ? res.data.data : (res.data.data?.data || []);
          // Count only unread (status '0' or 0)
          const unread = list.filter(n => String(n.status) === '0').length;
          setUnreadCount(unread);
        }
      });
    }
  }, [userDetails?.user_id]);

  // Generate the last 30 days starting with 30 days ago, ending at Today
  useEffect(() => {
    const generatedDates = [];
    const today = new Date();
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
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
    if (!activity) return;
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

      postRequest('/edit-acitivity', payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === 'success') {
          toast.success(message);
          setTimeout(() => {
            fetchActivities();
            setIsEditActivityOpen(false);
            navigate('/student/dashboard', { replace: true });
          }, 1000);
        } else {
          toast.error(message);
        }
      });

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

      postRequest('/delete-acitivity', payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === 'success') {
          setActivities(prev => (prev || []).filter(act => act.id !== id));
          setIsEditActivityOpen(false);
          toast.success(message);
        } else {
          toast.error(message);
        }
      });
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

  // Resolve today's date string for marking the "Today" pill
  const todayObj = new Date();
  const isSameDay = (a, b) =>
    a && b &&
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  // Greeting name from the logged-in user (falls back gracefully)
  const greetingName = userDetails?.name || userDetails?.first_name || 'Devotee';

  return (
    <div className="min-h-screen bg-background font-sans pb-24 relative overflow-x-hidden">
      <div className="paper-grain"></div>
      <div className="golden-glow fixed inset-0 pointer-events-none"></div>

      {/* Top App Bar */}
      <header className="app-fixed sticky top-0 w-full z-50 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="flex items-center gap-3">
          <h1 className="font-headline-md text-headline-md-mobile text-tertiary">SadhanaGPT</h1>
        </div>
        <button
          onClick={() => {
            setShowNotifications(true);
            setUnreadCount(0);
          }}
          className="relative transition-opacity duration-200 hover:opacity-80 active:scale-95"
        >
          <span className="material-symbols-outlined text-primary text-2xl">notifications</span>
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-secondary border-2 border-surface text-[9px] font-bold text-on-secondary">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : (
            <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-secondary border-2 border-surface rounded-full"></span>
          )}
        </button>
      </header>

      <main className="relative z-10 px-gutter pt-6">

        {/* Hero Greeting */}
        <section className="mb-8">
          <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface-variant italic">Hari Bol, {greetingName}</h2>
          <p className="font-body-md text-body-md text-outline">May your focus today be as steady as a flame.</p>
        </section>

        {/* 30-Day Date Strip */}
        <section className="mb-10 -mx-gutter px-gutter overflow-hidden">
          <div ref={dateContainerRef} className="flex gap-3 overflow-x-auto hide-scrollbar scroll-smooth py-2">
            {dates.map((item) => {
              const isToday = isSameDay(item.fullDate, todayObj);
              return (
                <button
                  key={item.id}
                  onClick={() => handleDateSelect(item.id)}
                  className={`flex-shrink-0 flex flex-col items-center justify-center transition-all select-none ${item.active
                    ? 'w-14 h-20 rounded-full bg-gradient-to-b from-primary-container to-secondary-container shadow-[0px_10px_30px_rgba(150,73,0,0.15)] text-white scale-110 mx-1'
                    : 'w-12 h-16 rounded-full border border-hairline text-on-surface'
                    }`}
                >
                  <span className={item.active ? 'font-label-md text-label-md uppercase tracking-wider' : 'font-label-sm text-label-sm'}>
                    {isToday ? 'Today' : item.day}
                  </span>
                  <span className={item.active ? 'font-headline-md text-headline-md font-extrabold leading-none' : 'font-body-lg text-body-lg font-bold'}>
                    {item.date}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Push Notification Enable Banner */}
        {!isPushEnabled && (
          <section className="mb-8">
            <div className="bg-surface-container-lowest border border-hairline shadow-[0px_10px_30px_rgba(42,30,22,0.05)] rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary">notifications_active</span>
                </div>
                <div>
                  <p className="font-headline-md text-body-md text-on-surface font-bold">Enable Reminders</p>
                  <p className="font-label-sm text-label-sm text-outline">Get weekly push notifications</p>
                </div>
              </div>
              <button
                onClick={handleEnablePushNotifications}
                className="px-4 py-2 bg-gradient-to-br from-primary-container to-secondary-container text-white font-label-sm text-label-sm font-bold rounded-full transition-transform active:scale-95 shadow-md"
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
          ) : activities?.length > 0 ? (
            activities.map((act) => {
              if (!act) return null;
              const activeDateObj = dates?.find(d => d.active)?.fullDate || new Date();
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
              <p className="font-headline-md text-headline-md text-on-surface-variant">No activities found</p>
              <p className="font-body-md text-body-md text-outline">Tap the + button to add one</p>
            </div>
          )}
        </section>

        {/* Quote Card */}
        <section className="mt-10 mb-12">
          <div className="bg-tertiary p-8 rounded-2xl border-l-4 border-secondary shadow-lg relative overflow-hidden">
            <span className="material-symbols-outlined fill absolute top-4 right-4 text-white/10 text-6xl">format_quote</span>
            <p className="font-headline-md text-headline-md text-white italic relative z-10">
              "The mind can be the best of friends or the worst of enemies. For one who has conquered it, it is the best of friends."
            </p>
            <p className="mt-4 font-label-md text-label-md text-secondary-fixed tracking-widest uppercase">Bhagavad Gita 6.6</p>
          </div>
        </section>
      </main>

      <NotificationsPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} />

      <NewActivityModal
        isOpen={isNewActivityOpen}
        onClose={() => setIsNewActivityOpen(false)}
        onSave={(activityData) => {
          try {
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
              const { message, type } = processResponse(response.data);
              if (type === 'success') {
                toast.success(message);
                setTimeout(() => {
                  fetchActivities();
                  setIsNewActivityOpen(false);
                  navigate('/student/dashboard', { replace: true });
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

      <div className="app-fixed fixed bottom-24 right-0 z-40 w-full px-6 flex justify-end pointer-events-none">
        <button
          onClick={() => setIsNewActivityOpen(true)}
          className="pointer-events-auto w-16 h-16 rounded-full bg-gradient-to-br from-primary-container to-secondary-container text-white shadow-2xl flex items-center justify-center transition-transform active:scale-90"
        >
          <span className="material-symbols-outlined text-4xl">add</span>
        </button>
      </div>

      <BottomNavigation />

      <AnimatePresence>
        {toastState.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`app-fixed fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border w-max max-w-[90%] ${toastState.type === 'error' ? 'bg-error-container border-error/20 text-on-error-container' : 'bg-[#E8F5E9] border-[#2E7D32]/20 text-[#2E7D32]'}`}
          >
            <span className="material-symbols-outlined fill text-xl">
              {toastState.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="font-body-md text-body-md font-bold truncate">{toastState.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StudentDashboard;

