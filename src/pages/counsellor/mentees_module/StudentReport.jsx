import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CounsellorBottomNavigation from '../../../components/counsellor/CounsellorBottomNavigation';
import { getRequest, postRequest } from '../../../services/api';

// --- Premium Chart Helpers (same as PersonalSadhanaAnalytics) ---
const timeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  if (typeof timeStr === 'number') return timeStr;
  if (typeof timeStr !== 'string') return 0;
  const cleanTime = timeStr.trim().toUpperCase();
  if (!cleanTime.includes(':')) return Number(cleanTime) || 0;
  try {
    const period = cleanTime.includes('PM') ? 'PM' : (cleanTime.includes('AM') ? 'AM' : null);
    const timePart = cleanTime.replace('AM', '').replace('PM', '').trim();
    let [hours, minutes] = timePart.split(':').map(Number);
    if (period === 'PM' && hours < 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return hours * 60 + (minutes || 0);
  } catch (e) { return 0; }
};

const minutesToTime = (totalMinutes) => {
  if (isNaN(totalMinutes) || totalMinutes === null) return "00:00 AM";
  let hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12; hours = hours ? hours : 12;
  return `${hours}:${String(minutes).padStart(2, '0')} ${ampm}`;
};

const DailyTooltip = ({ dateStr, value, label, position }) => {
  let displayDate = "";
  if (dateStr) {
    const d = new Date(dateStr);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (!isNaN(d.getTime())) displayDate = `${months[d.getMonth()]} ${d.getDate()}`;
  }
  return (
    <motion.div initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 10 }}
      className="absolute z-50 pointer-events-none" style={{ left: position.x, top: -65, transform: 'translateX(-50%)' }}>
      <div className="bg-inverse-surface/95 backdrop-blur-md text-inverse-on-surface px-4 py-2 rounded-2xl shadow-2xl relative border border-white/10 flex flex-col items-center">
        <div className="text-[9px] font-black text-secondary-fixed-dim uppercase tracking-[0.2em] mb-0.5">{displayDate}</div>
        <div className="text-[15px] font-black whitespace-nowrap leading-tight">{value} <span className="text-[11px] font-bold text-inverse-on-surface/70">{label}</span></div>
        <div className="absolute -bottom-1 w-3 h-3 bg-inverse-surface rotate-45 border-r border-b border-white/5"></div>
      </div>
    </motion.div>
  );
};

const MiniChart = ({ data, dates, color, label }) => {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const svgWidth = 320, svgHeight = 160;
  const margin = { top: 15, right: 15, bottom: 30, left: 45 };
  const width = svgWidth - margin.left - margin.right;
  const height = svgHeight - margin.top - margin.bottom;
  const isTimeType = label.toLowerCase() === 'time' || label.toLowerCase().includes('avg. time');
  const values = data.map(v => { if (typeof v === 'string' && v.includes(':')) return timeToMinutes(v); return Number(v || 0); });
  const max = Math.max(...values, 1), min = Math.min(...values, 0), range = max - min || 1;
  const step = width / Math.max(values.length - 1, 1);
  const points = values.map((val, i) => ({ x: margin.left + i * step, y: margin.top + height - ((val - min) / range) * height }));
  const pathData = points.map((p, i) => { if (i === 0) return `M ${p.x} ${p.y}`; const prev = points[i - 1]; const cpX = prev.x + (p.x - prev.x) / 2; return `C ${cpX} ${prev.y}, ${cpX} ${p.y}, ${p.x} ${p.y}`; }).join(' ');
  const areaData = `${pathData} L ${points[points.length - 1].x} ${margin.top + height} L ${points[0].x} ${margin.top + height} Z`;
  const handleInteraction = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const xInsideChart = (rawX * (svgWidth / rect.width)) - margin.left;
    const percent = Math.max(0, Math.min(1, xInsideChart / width));
    const index = Math.round(percent * (data.length - 1));
    if (index >= 0 && index < data.length) { setHoverIndex(index); setTooltipPos({ x: points[index].x, y: 0 }); }
  };
  const gradId = `grad-mentee-${label.replace(/[^a-zA-Z0-9]/g, '')}-${data.length}`;
  const yTicks = [max, min + range * 0.66, min + range * 0.33, min];
  const formatY = (v) => isTimeType ? minutesToTime(Math.round(v)) : (Number(v) % 1 === 0 ? v : Number(v).toFixed(1));
  const skipFactor = Math.ceil(data.length / 8);
  return (
    <div className="relative w-full h-40 mt-2 touch-none" onPointerMove={handleInteraction} onPointerLeave={() => setHoverIndex(null)} onTouchStart={handleInteraction} onTouchMove={handleInteraction} onTouchEnd={() => setTimeout(() => setHoverIndex(null), 1000)}>
      <AnimatePresence>
        {hoverIndex !== null && <DailyTooltip dateStr={dates?.[hoverIndex] || ''} value={isTimeType ? minutesToTime(values[hoverIndex]) : data[hoverIndex]} label={isTimeType ? '' : label} position={tooltipPos} />}
      </AnimatePresence>
      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible pointer-events-none">
        <defs><linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <g className="opacity-70">
          {yTicks.map((yVal, idx) => {
            const yPos = margin.top + height - ((yVal - min) / range) * height; const fVal = formatY(yVal); const split = String(fVal).split(' '); return (
              <g key={`y-${idx}`}>
                <line x1={margin.left} y1={yPos} x2={margin.left + width} y2={yPos} stroke="#ddc1b0" strokeDasharray="3 3" strokeWidth="1" />
                <text x={margin.left - 8} y={yPos} fontSize="10" fill="#8a7264" textAnchor="end" fontWeight="bold">
                  {split.length > 1 ? <><tspan x={margin.left - 8} dy="-2">{split[0]}</tspan><tspan x={margin.left - 8} dy="10" fontSize="8">{split[1]}</tspan></> : <tspan x={margin.left - 8} dy="3">{fVal}</tspan>}
                </text>
              </g>
            );
          })}
          {points.map((p, idx) => {
            if (idx % skipFactor !== 0 && idx !== points.length - 1) return null; const d = dates?.[idx] ? new Date(dates[idx]) : null; const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return (
              <g key={`x-${idx}`}>
                <line x1={p.x} y1={margin.top} x2={p.x} y2={margin.top + height} stroke="#ddc1b0" strokeDasharray="3 3" strokeWidth="1" />
                {d && !isNaN(d.getTime()) && <text x={p.x} y={margin.top + height + 14} fontSize="9" fill="#8a7264" textAnchor="middle" fontWeight="bold"><tspan x={p.x} dy="0">{d.getDate()}</tspan><tspan x={p.x} dy="10" fontSize="8">{months[d.getMonth()]}</tspan></text>}
              </g>
            );
          })}
        </g>
        <motion.path d={areaData} fill={`url(#${gradId})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        <motion.path d={pathData} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, ease: "easeOut" }} className="drop-shadow-md" />
        <AnimatePresence>
          {points.map((p, i) => ((hoverIndex === i || (i === points.length - 1 && hoverIndex === null)) && (
            <motion.g key={`pt-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <line x1={p.x} y1={margin.top} x2={p.x} y2={margin.top + height} stroke={color} strokeWidth="1.5" strokeOpacity={hoverIndex === i ? 0.4 : 0.1} />
              <circle cx={p.x} cy={p.y} r="5" fill="white" stroke={color} strokeWidth="2.5" className="drop-shadow-lg" />
            </motion.g>
          )))}
        </AnimatePresence>
      </svg>
    </div>
  );
};
// --- End Premium Chart ---

const DUMMY_CHART = ({ label }) => (
  <div className="w-full h-40 mt-2 flex items-center justify-center text-outline/50 text-[12px] border border-dashed border-hairline rounded-xl">No data for {label}</div>
);


const formatValue = (val) => {
  if (val === null || val === undefined) return '0';
  const strVal = String(val);
  if (strVal.includes(':')) {
    const [h, m, s] = strVal.split(':').map(n => parseInt(n, 10) || 0);
    return `${(h * 60) + m + (s > 30 ? 1 : 0)}`;
  }
  return parseFloat(val).toFixed(1).replace(/\.0$/, '');
};

const formatDateSnippet = (dateStr) => {
  if (!dateStr || dateStr === 'N/A') return 'N/A';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getDate()}-${months[d.getMonth()]}-${d.getFullYear()}`;
};

const StudentReport = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { userDetails } = useOutletContext();
  const [isLoading, setIsLoading] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState('7 Days');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [notificationHeading, setNotificationHeading] = useState('');
  const [notificationDesc, setNotificationDesc] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => { setToastMessage(msg); setTimeout(() => setToastMessage(''), 3000); };

  const fetchStudentDetails = useCallback(() => {
    setIsLoading(true);
    let filter = activeTab === 'Month' ? "30days" : activeTab === 'Custom' ? "custom" : "7days";
    getRequest('/student-details', { user_id: userDetails.user_id, student_id: id, filter, start_date: customStartDate, end_date: customEndDate }, (response) => {
      if (response.data?.status === 1) setReportData(response.data.data);
      else showToast(response.data?.message || "Failed to load report");
      setIsLoading(false);
    });
  }, [userDetails.user_id, id, activeTab, customStartDate, customEndDate]);

  useEffect(() => { fetchStudentDetails(); }, [fetchStudentDetails]);

  const handleSendNotification = () => {
    if (!notificationDesc.trim()) return showToast('Please enter a message...');
    setIsSending(true);
    postRequest('/cusotm-notification', { user_id: userDetails.user_id, student_id: id, heading: '', description: notificationDesc }, (res) => {
      setIsSending(false);
      // Handle both { status: 1 } and { success: true } API response wrappers
      if (res.data?.status === 1 || res.data?.success === true) {
        setIsNotificationModalOpen(false);
        showToast('Notification Sent!');
        setNotificationDesc('');
      } else {
        showToast(res.data?.message || "Failed to send notification");
      }
    });
  };

  /* AI Analysis — commented out for individual report view
  const handleAiAnalysis = () => {
    const dataForAi = [{ student_id: id, name: reportData?.student?.name || 'Student', date: new Date().toISOString().split('T')[0], activities: reportData?.activities_analytics || [] }];
    navigate('/counsellor/ai-chat', { state: { studentsData: dataForAi } });
  };
  */

  const studentInfo = reportData?.student || location.state?.student || { name: 'Loading...' };

  return (
    <div className="min-h-screen bg-background font-body-md text-on-surface pb-32">
      <div className="golden-glow fixed inset-0 pointer-events-none" />
      <AnimatePresence>{toastMessage && (<motion.div initial={{ y: -20 }} animate={{ y: 0 }} exit={{ y: -20 }} className="fixed top-24 left-0 right-0 z-50 flex justify-center"><div className="bg-inverse-surface text-inverse-on-surface px-6 py-3 rounded-full shadow-xl font-bold text-sm">{toastMessage}</div></motion.div>)}</AnimatePresence>

      {/* Top App Bar */}
      <header className="sticky top-0 w-full z-40 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} aria-label="Go back" className="text-primary hover:opacity-80 transition-opacity">
            <span className="material-symbols-outlined text-[28px]">arrow_back</span>
          </button>
          <h1 className="font-headline-md text-headline-md-mobile text-primary">Mentee Report</h1>
        </div>
        <button className="text-primary hover:opacity-80 transition-opacity">
          <span className="material-symbols-outlined">more_vert</span>
        </button>
      </header>

      <main className="relative max-w-md mx-auto px-container-padding pt-6 pb-8">
        {/* Profile Block */}
        <section className="flex flex-col items-center mb-section-margin">
          <div className="relative mb-4">
            <div className="w-24 h-24 rounded-full border-[3px] border-hairline p-1 shadow-sm">
              <img src={studentInfo.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(studentInfo.name)}&background=f58220&color=fff&bold=true`} className="w-full h-full rounded-full object-cover" />
            </div>
            <div className="absolute bottom-0 right-0 bg-primary w-6 h-6 rounded-full flex items-center justify-center border-2 border-surface">
              <span className="material-symbols-outlined text-[14px] text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
            </div>
          </div>
          <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-1 text-center">{studentInfo.name}</h2>
          <p className="font-label-md text-label-md text-primary-container mb-6 flex items-center gap-1.5">
            {studentInfo.center_name || 'No Group'} • {studentInfo.label_name || 'No Label'}
          </p>

          {/* 3-cell stat grid */}
          <div className="grid grid-cols-3 gap-3 w-full">
            <div className="bg-surface-container-low border border-hairline rounded-2xl p-3 flex flex-col items-center shadow-paper">
              <span className="font-label-sm text-label-sm text-outline mb-1 uppercase tracking-wider">Label</span>
              <span className="font-body-md text-body-md text-on-surface font-semibold leading-tight text-center">{studentInfo.label_name || '—'}</span>
            </div>
            <div className="bg-surface-container-low border border-hairline rounded-2xl p-3 flex flex-col items-center shadow-paper">
              <span className="font-label-sm text-label-sm text-outline mb-1 uppercase tracking-wider">Birthday</span>
              <span className="font-body-md text-body-md text-on-surface font-semibold leading-tight text-center">{formatDateSnippet(studentInfo.birthday)}</span>
            </div>
            <div className="bg-surface-container-low border border-hairline rounded-2xl p-3 flex flex-col items-center shadow-paper overflow-hidden">
              <span className="font-label-sm text-label-sm text-outline mb-1 uppercase tracking-wider">Joined</span>
              <span className="font-body-md text-body-md text-on-surface font-semibold leading-tight text-center">{formatDateSnippet(studentInfo.created_at)}</span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 text-outline font-medium text-xs">
            <span className="material-symbols-outlined text-[16px]">mail</span>
            <span>{studentInfo.email || 'N/A'}</span>
          </div>
        </section>

        {/* Filter Control */}
        <section className="mb-8">
          <div className="bg-surface-container-lowest p-1 rounded-full flex gap-1 border border-hairline">
            {['7 Days', 'Month', 'Custom'].map(t => (
              <button key={t} onClick={() => setActiveTab(t)} className={`flex-1 py-2 rounded-full font-label-md text-label-md transition-all ${activeTab === t ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant hover:text-primary'}`}>{t}</button>
            ))}
          </div>
          {activeTab === 'Custom' && (
            <div className="mt-4 flex items-center gap-2">
              <input type="date" value={customStartDate} onChange={e => setCustomStartDate(e.target.value)} className="flex-1 bg-surface-container-low border border-hairline rounded-xl h-10 px-3 text-body-md focus:ring-1 focus:ring-primary" />
              <span className="text-on-surface-variant">to</span>
              <input type="date" value={customEndDate} onChange={e => setCustomEndDate(e.target.value)} className="flex-1 bg-surface-container-low border border-hairline rounded-xl h-10 px-3 text-body-md focus:ring-1 focus:ring-primary" />
            </div>
          )}
        </section>

        {isLoading ? (
          <div className="text-center py-20 font-bold text-on-surface-variant">Loading analysis...</div>
        ) : (
          <div className="space-y-6">
            {reportData?.activities_analytics?.map(act => (
              <div key={act.activity_id} className="bg-surface-container-lowest border border-hairline rounded-2xl p-5 shadow-paper">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-headline-md text-headline-md text-on-surface">{act.name}</h3>
                  <div className="text-right">
                    <span className="text-primary font-bold text-headline-md">{formatValue(act.value)}</span>
                    <span className="block text-label-sm text-on-surface-variant uppercase tracking-wider">{act.label}</span>
                  </div>
                </div>
                {act.daily_data && act.daily_data.length > 0 ? (
                  <MiniChart
                    data={act.daily_data.map(d => d.count)}
                    dates={act.daily_data.map(d => d.activity_date)}
                    color={act.color || '#964900'}
                    label={act.label}
                  />
                ) : (
                  <DUMMY_CHART label={act.label} />
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Fixed Bottom Action Bar */}
      <div className="fixed bottom-[80px] left-0 right-0 z-40 px-4 pt-4 pb-4 max-w-md mx-auto bg-surface/90 backdrop-blur-xl border-t border-hairline flex gap-3">
        <button onClick={() => navigate(`/counsellor/mentee/${id}/conversation`, { state: { student: studentInfo } })} className="flex-1 h-14 rounded-full bg-tertiary text-on-tertiary font-label-md text-label-md flex items-center justify-center gap-2 shadow-paper hover:brightness-110 active:scale-95 transition-all">
          <span className="material-symbols-outlined text-[20px]">edit_note</span>
          Counselling Notes
        </button>
        <button onClick={() => setIsNotificationModalOpen(true)} className="flex-1 h-14 rounded-full saffron-gradient text-on-primary font-label-md text-label-md flex items-center justify-center gap-2 shadow-paper hover:brightness-110 active:scale-95 transition-all">
          <span className="material-symbols-outlined text-[20px]">send</span>
          Notify
        </button>
      </div>

      {/* Bottom Sheet Modal */}
      <AnimatePresence>
        {isNotificationModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 backdrop-blur-sm" onClick={() => setIsNotificationModalOpen(false)}>
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 300 }} className="bg-surface-container-lowest w-full max-w-md p-6 rounded-t-2xl border-t border-hairline shadow-paper relative" onClick={(e) => e.stopPropagation()}>
              <div className="w-12 h-1.5 bg-outline-variant/30 rounded-full mx-auto mb-6"></div>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-full overflow-hidden border border-hairline">
                  <img src={studentInfo.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(studentInfo.name)}&background=f58220&color=fff&bold=true`} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h4 className="font-headline-md text-headline-md text-on-surface leading-tight">Send Notification</h4>
                  <p className="text-label-sm text-on-surface-variant">To: {studentInfo.name}</p>
                </div>
              </div>
              <div className="mb-6">
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase tracking-widest mb-2 px-1">Message</label>
                <textarea value={notificationDesc} onChange={e => setNotificationDesc(e.target.value)} placeholder="Type your encouragement or feedback..." rows={4} className="w-full bg-surface-container-low border border-hairline rounded-2xl p-4 focus:ring-1 focus:ring-primary focus:border-primary text-body-md resize-none placeholder:text-on-surface-variant/40 outline-none" />
              </div>
              <div className="space-y-3">
                <button onClick={handleSendNotification} disabled={isSending} className="w-full h-14 rounded-full saffron-gradient text-on-primary font-label-md text-label-md flex items-center justify-center gap-2 shadow-lg disabled:opacity-60">
                  {isSending ? 'Sending...' : 'Send Encouragement'}
                </button>
                <button onClick={() => setIsNotificationModalOpen(false)} className="w-full h-12 rounded-full text-on-surface-variant font-label-md text-label-md flex items-center justify-center">
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CounsellorBottomNavigation />
    </div>
  );
};

export default StudentReport;
