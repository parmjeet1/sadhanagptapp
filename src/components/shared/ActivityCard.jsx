import React, { useState, useRef, useEffect } from 'react';
import { motion, useAnimation, useMotionValue, useTransform } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { postRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

const ActivityCard = ({ activity, onProgressUpdate, onEdit, selectedDate }) => {

  const { userDetails } = useOutletContext();
  const [isCompleted, setIsCompleted] = useState(activity.status === 'Completed');

  const minutesToTime = (totalMinutes) => {
    let hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const minutesTo24HourTime = (totalMinutes) => {
    if (isNaN(totalMinutes) || totalMinutes == null) return '';
    const hours = Math.floor(totalMinutes / 60);
    const mins = Math.floor(totalMinutes % 60);
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  const timeToMinutesOffset = (timeStr) => {
    if (!timeStr || !timeStr.includes(':')) return 480;
    try {
      const parts = timeStr.trim().split(' ');
      const [hPart, mPart] = parts[0].split(':').map(Number);
      const period = parts[1] || (hPart >= 12 ? 'PM' : 'AM');
      let hours = hPart;
      if (period === 'PM' && hours < 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return hours * 60 + (mPart || 0);
    } catch (e) {
      return 480;
    }
  };

  const extractMax = (progStr, type) => {
    if (type === 'TIME') return 1440; // 24 hours in minutes
    if (!progStr) return 1;
    const parts = progStr.split('/');
    if (parts.length === 2) return parseFloat(parts[1]) || 1;
    return 1;
  };

  const extractCurrent = (progStr, type) => {
    if (type === 'TIME') {
      const parts = progStr.split('/');
      return timeToMinutesOffset(parts[0] || '');
    }
    if (!progStr) return 0;
    const parts = progStr.split('/');
    if (parts.length > 0) return parseFloat(parts[0]) || 0;
    return 0;
  };

  const extractSuffix = (progStr) => {
    if (!progStr) return '';
    const parts = progStr.split('/');
    if (parts.length === 2) {
      const suffixMatch = parts[1].trim().match(/[a-zA-Z]+$/);
      return suffixMatch ? suffixMatch[0] : '';
    }
    return '';
  };

  const isBoolean = activity.type === 'YES/NO' || activity.type === 'boolean';
  const isTimeType = activity.type === 'TIME' || activity.type === 'time';
  const maxVal = extractMax(activity.progress, activity.type);
  const initialCurrent = isCompleted && !isTimeType ? maxVal : extractCurrent(activity.progress, activity.type);
  const suffix = extractSuffix(activity.progress);

  const formatTime = (timeStr) => {
    if (!timeStr || typeof timeStr !== 'string') return timeStr || '';
    if (timeStr.toLowerCase().includes('am') || timeStr.toLowerCase().includes('pm')) return timeStr.toUpperCase();
    return timeStr; // Fallback
  };

  const [currentVal, setCurrentVal] = useState(initialCurrent);

  // --- API Integrations & State for POST /add-daily-report --- //
  const [lastSavedVal, setLastSavedVal] = useState(initialCurrent);

  // Sync internal state if parent prop data changes asynchronously (e.g. from /report-as-per-date)
  useEffect(() => {
    const isThisTimeType = activity.type === 'TIME' || activity.type === 'time';
    const newMax = extractMax(activity.progress, activity.type);
    const newCurrent = (activity.status === 'Completed' && !isThisTimeType) ? newMax : extractCurrent(activity.progress, activity.type);
    setCurrentVal(newCurrent);
    setIsCompleted(activity.status === 'Completed');
    setLastSavedVal(newCurrent);
  }, [activity.progress, activity.status]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const currentValRef = useRef(currentVal);
  useEffect(() => { currentValRef.current = currentVal; }, [currentVal]);

  const submitDailyReport = async (finalVal) => {
    // Deduplication check
    if (finalVal === lastSavedVal) return;

    try {
      setIsSubmitting(true);
      setToastMessage(null);

      // Use selected date passed from dashboard, fallback to today
      const formattedDate = selectedDate || new Date().toISOString().split('T')[0];

      let unitToSender = activity.unit || 'count';
      if (!activity.unit) {
        if (activity.type === 'COUNT') unitToSender = 'rounds';
        if (activity.type === 'DURATION') unitToSender = 'min';
        if (activity.type === 'TIME') unitToSender = 'time';
      }

      const payload = {
        activity_id: activity.id,
        count: finalVal,
        activity_date: formattedDate,

        user_id: userDetails.user_id
      };


      const response = await new Promise((resolve) => {
        postRequest('/add-daily-report', payload, resolve);
      });

      const { message, type } = processResponse(response?.data);

      if (type === 'success') {
        setLastSavedVal(finalVal);
        setToastMessage({ type: 'success', text: 'Saved!' });

        if (onProgressUpdate) {
          const isComplete = isTimeType ? true : finalVal >= maxVal;
          let newProgressStr = isTimeType ? `${minutesToTime(finalVal)} / ${activity.target || '10:00 AM'}` : `${finalVal}${suffix || ''} / ${maxVal}${suffix || ''}`;

          if (activity?.type === 'YES/NO' || activity?.type === 'boolean') {
            newProgressStr = '';
          }

          onProgressUpdate(activity?.id, {
            progress: newProgressStr,
            status: isComplete ? 'Completed' : 'Pending',
            target: maxVal
          });
        }
      } else {
        throw new Error(message || 'API Default Error');
      }

    } catch (err) {
      console.error("Failed to save report:", err);
      setToastMessage({ type: 'error', text: 'Error!' });

      // Revert UI to the last successfully saved value
      setCurrentVal(lastSavedVal);
      const revertedCompleted = lastSavedVal >= maxVal;
      setIsCompleted(revertedCompleted);

      if (onProgressUpdate) {
        onProgressUpdate(activity.id, {
          progress: `${lastSavedVal}${suffix} / ${maxVal}${suffix}`,
          status: revertedCompleted ? 'Completed' : 'Pending'
        });
      }
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setToastMessage(null), 2500); // Clear toast after a while
    }
  };

  // --- Animation and Drag logic for Slider (COUNT/TIME/DURATION) --- //
  const sliderRef = useRef(null);
  const [sliderWidth, setSliderWidth] = useState(0);

  useEffect(() => {
    if (sliderRef.current) {
      setSliderWidth(sliderRef.current.offsetWidth);
    }
  }, []);

  const handlePointerDown = (e) => {
    if (isBoolean) return;
    setIsDragging(true);
    updateScrubber(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (isBoolean || !isDragging) return;
    updateScrubber(e.clientX);
  };

  const handlePointerUpOrLeave = () => {
    if (isBoolean || !isDragging) return;
    setIsDragging(false);

    // For time activities, we calculate based on step
    const finalVal = isTimeType ? (Math.round(currentValRef.current / 5) * 5) : currentValRef.current;
    submitDailyReport(finalVal);
  };

  const updateScrubber = (clientX) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percentage = x / rect.width;

    let newVal = Math.round(percentage * maxVal);
    currentValRef.current = newVal; // Sync immediately to prevent pointerUp race condition
    setCurrentVal(newVal);

    if (newVal >= maxVal && !isCompleted) {
      setIsCompleted(true);
    } else if (newVal < maxVal && isCompleted) {
      setIsCompleted(false);
    }
  };

  // --- Logic for Full Swipe (YES/NO) & Edit options --- //
  const cardControls = useAnimation();
  const cardX = useMotionValue(0);
  const background = useTransform(cardX, [-80, 0, 80], ['#fee2e2', '#ffffff', '#dcfce7']);

  const handleCardDragEnd = (event, info) => {
    const swipeRightThreshold = 100;
    const swipeLeftThreshold = -80;

    if (info.offset.x > swipeRightThreshold) {
      if (isBoolean && !isCompleted) {
        setIsCompleted(true);
        if (onProgressUpdate) onProgressUpdate(activity.id, { status: 'Completed' });
        submitDailyReport(1);
      }
    } else if (info.offset.x < swipeLeftThreshold) {
      if (isBoolean && isCompleted) {
        setIsCompleted(false);
        if (onProgressUpdate) onProgressUpdate(activity.id, { status: 'Pending' });
        submitDailyReport(0);
      } else {
        console.log("Opened edit/delete for", activity.title);
      }
    }

    cardControls.start({ x: 0, transition: { type: 'spring', stiffness: 300, damping: 20 } });
  };

  let displayPercentage = isCompleted && !isTimeType ? 100 : (maxVal > 0 ? (currentVal / maxVal) * 100 : 0);
  if (isBoolean && !isCompleted) displayPercentage = 0;
  if (isBoolean && isCompleted) displayPercentage = 100;
  if (isTimeType) displayPercentage = (currentVal / 1440) * 100;

  return (
    <div className="relative w-full mb-card-gap rounded-xl overflow-hidden border border-hairline shadow-[0px_10px_30px_rgba(42,30,22,0.05)] bg-surface-container-lowest group transition-all active:scale-[0.98]">
      <motion.div
        className="absolute inset-0 flex items-center justify-between px-6 z-0"
        style={{ background }}
      >
        <div className="font-bold text-green-700 flex items-center gap-2">
          {isBoolean && !isCompleted && <><svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg> Complete</>}
        </div>
        <div className="font-bold text-red-700 flex items-center gap-2">
          {isBoolean && isCompleted ? 'Undo' : 'Edit/Options'}
        </div>
      </motion.div>

      <motion.div
        drag={isBoolean ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.4}
        onDragEnd={handleCardDragEnd}
        animate={cardControls}
        style={{ x: isBoolean ? cardX : 0 }}
        className="relative z-10 w-full h-full bg-surface-container-lowest rounded-xl p-5 select-none"
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-4">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center ${activity?.iconChipClass ? `${activity.iconChipClass} ${activity?.iconSymbolClass || 'text-primary'}` : ''}`}
              style={activity?.iconChipClass ? undefined : { backgroundColor: activity?.iconBgColor || '#ffdcc6', color: activity?.iconColor || '#964900' }}
            >
              {activity?.iconSvg}
            </div>
            <div className="flex-1">
              <h3 className="font-headline-md text-headline-md text-on-surface leading-tight">{activity?.title || 'Activity'}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="font-label-sm text-label-sm text-outline uppercase tracking-wider">{activity?.type || 'Other'}</p>
                {String(activity?.visibility) === '1' ? (
                  <span className="material-symbols-outlined text-outline text-base" title="Private">visibility_off</span>
                ) : (
                  <span className="material-symbols-outlined text-outline text-base" title="Shared">public</span>
                )}
              </div>
            </div>
          </div>

          <div className="relative flex items-center h-[26px]">
            {isSubmitting ? (
              <div className="w-[18px] h-[18px] border-[2px] border-primary-container border-t-transparent rounded-full animate-spin"></div>
            ) : toastMessage ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap ${toastMessage.type === 'success' ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-error-container text-on-error-container'}`}
              >
                {toastMessage.text}
              </motion.div>
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onEdit) onEdit(activity);
                }}
                className="text-outline-variant hover:text-outline outline-none relative z-20 transition-colors flex items-center justify-center p-1"
              >
                <span className="material-symbols-outlined text-xl">edit</span>
              </button>
            )}
          </div>
        </div>

        {isTimeType ? (
          <div className="w-full mb-3 mt-1 rounded-xl overflow-hidden border border-hairline bg-surface-container-low ring-2 ring-transparent focus-within:ring-primary-container transition-all">
            <input
              type="time"
              value={minutesTo24HourTime(currentVal)}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                const [h, m] = val.split(':').map(Number);
                const totalMins = h * 60 + m;
                setCurrentVal(totalMins);
                currentValRef.current = totalMins;
                setIsCompleted(true);
                submitDailyReport(totalMins);
              }}
              className="w-full bg-transparent text-[22px] font-black tracking-widest text-center text-primary px-4 py-3 outline-none"
            />
          </div>
        ) : isBoolean ? (
          <div className="bg-surface-variant p-1 rounded-[20px] flex items-center mb-4 mt-1 relative overflow-hidden h-[54px]">
            <motion.div
              initial={false}
              animate={{
                x: currentVal === 1 ? '0%' : '100%',
                backgroundColor: currentVal === 1 ? '#E8F5E9' : '#ffdad6'
              }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute top-1 left-1 bottom-1 w-[calc(50%-4px)] rounded-[16px] shadow-sm z-0"
            />
            <button
              onClick={() => {
                if (currentVal === 1) return;
                setCurrentVal(1);
                setIsCompleted(true);
                submitDailyReport(1);
              }}
              className={`flex-1 h-full relative z-10 font-black text-[13px] tracking-widest transition-colors flex items-center justify-center gap-2 ${currentVal === 1 ? 'text-[#2E7D32]' : 'text-outline'}`}
            >
              {currentVal === 1 && <span className="material-symbols-outlined fill text-base">check_circle</span>}
              YES
            </button>
            <button
              onClick={() => {
                if (currentVal === 0) return;
                setCurrentVal(0);
                setIsCompleted(false);
                submitDailyReport(0);
              }}
              className={`flex-1 h-full relative z-10 font-black text-[13px] tracking-widest transition-colors flex items-center justify-center gap-2 ${currentVal === 0 ? 'text-on-error-container' : 'text-outline'}`}
            >
              {currentVal === 0 && <span className="material-symbols-outlined fill text-base">cancel</span>}
              NO
            </button>
          </div>
        ) : (
          <div
            className="w-full py-4 -my-4 mb-3 relative cursor-pointer touch-none"
            ref={sliderRef}
            onPointerDown={(e) => {
                e.target.setPointerCapture(e.pointerId);
                handlePointerDown(e);
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => {
                if (e.target.hasPointerCapture(e.pointerId)) {
                    e.target.releasePointerCapture(e.pointerId);
                }
                handlePointerUpOrLeave(e);
            }}
            onPointerCancel={handlePointerUpOrLeave}
          >
            <div className="w-full bg-surface-variant h-[8px] rounded-full relative pointer-events-none">
              <motion.div
                initial={false}
                animate={{ width: `${Math.max(displayPercentage, 0.5)}%` }}
                transition={{ type: "spring", bounce: 0, duration: 0.1 }}
                className="absolute top-0 left-0 h-full rounded-full"
                style={{ backgroundColor: isCompleted ? '#4CAF50' : '#f58220' }}
              />
              {!isBoolean && (
                <motion.div
                  initial={false}
                  animate={{ left: `${displayPercentage}%` }}
                  transition={{ type: "spring", bounce: 0, duration: 0.1 }}
                  className="absolute top-1/2 -ml-3.5 -mt-3.5 w-7 h-7 bg-white border-[3px] rounded-full shadow-lg z-10 drop-shadow-[0_4px_6px_rgba(42,30,22,0.15)]"
                  style={{ borderColor: isCompleted ? '#4CAF50' : '#f58220' }}
                />
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-1">
          {isCompleted && !isDragging ? (
            <div className="flex items-center gap-1.5 text-[#2E7D32] font-bold font-label-md text-label-md">
              <span className="material-symbols-outlined fill text-base">check_circle</span>
              {isTimeType ? `Logged: ${minutesToTime(currentVal)}` : 'Completed'}
            </div>
          ) : (
            <div className="font-label-md text-label-md font-bold text-on-surface">
              {isTimeType ? `Pending Time Log` : (!isBoolean ? `${currentVal}${suffix} / ${maxVal}${suffix}` : (activity.progress || ''))}
            </div>
          )}

          {!isCompleted && activity.hint && !isTimeType && (
            <div className="text-[10px] font-bold text-outline uppercase tracking-wider flex items-center gap-1 select-none">
              {!isBoolean ? 'DRAG SLIDER TO UPDATE' : (activity.hint || 'TAP TO SELECT')}
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ActivityCard;
