import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CounsellorBottomNavigation from '../../../components/counsellor/CounsellorBottomNavigation';
import { getRequest, postRequest } from '../../../services/api';
import { processResponse } from '../../../utils/apiUtils';

const GroupMenteesList = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { userDetails } = useOutletContext();
  
  const { centerId, groupName } = location.state || { centerId: '', groupName: 'Group' };
  
  const [students, setStudents] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLabel, setSelectedLabel] = useState('All');
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isLabelPopupOpen, setIsLabelPopupOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  
  const [editingStudent, setEditingStudent] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkLabel, setBulkLabel] = useState('');
  
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);
  const [aiDateFrom, setAiDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [aiDateTo, setAiDateTo] = useState(new Date().toISOString().split('T')[0]);
  
  const SELECTION_LIMIT = 50;
  const observerTarget = useRef(null);

  const fetchLabels = useCallback(() => {
    if (!centerId) return;
    getRequest('/lable-list', { user_id: userDetails.user_id, center_id: centerId }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setLabels(res.data.map(l => ({ id: l.label_id, name: l.label_name })));
      }
    });
  }, [userDetails.user_id, centerId]);

  const fetchStudents = useCallback((pageNum = 1, shouldAppend = false) => {
    if (!centerId) return;
    setIsLoading(true);
    const payload = {
      user_id: userDetails.user_id,
      page_no: pageNum,
      center_id: centerId,
      label_id: (selectedLabel === 'All' || selectedLabel === 'un-categorized') ? "" : selectedLabel,
      search_text: searchQuery,
      ...(selectedLabel === 'un-categorized' && { categroy: 'un-categorized' })
    };

    getRequest('/student-list', payload, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const rawData = Array.isArray(res.data) ? res.data : (res.data && Array.isArray(res.data.data) ? res.data.data : []);
        const mappedStudents = rawData.map(s => ({
          id: s.user_id,
          name: s.name,
          group: s.center_name || 'N/A',
          label: s.label_name || 'N/A',
          center_id: s.center_id,
          label_id: s.label_id,
          notificationStatus: s.notification_status,
          avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random`,
          activities: s.activities || []
        }));
        setStudents(prev => shouldAppend ? [...prev, ...mappedStudents] : mappedStudents);
        setTotalPages(res.total_page || 1);
      }
      setIsLoading(false);
    });
  }, [userDetails.user_id, centerId, selectedLabel, searchQuery]);

  useEffect(() => { fetchLabels(); }, [fetchLabels]);
  useEffect(() => { fetchStudents(1, false); setPage(1); }, [fetchStudents]);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !isLoading && page < totalPages) {
        const nextPage = page + 1;
        setPage(nextPage);
        fetchStudents(nextPage, true);
      }
    }, { threshold: 0.1 });
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => { if (observerTarget.current) observer.unobserve(observerTarget.current); };
  }, [page, totalPages, isLoading, fetchStudents]);

  const showError = (msg) => { setErrorMessage(msg); setTimeout(() => setErrorMessage(''), 3000); };
  const showSuccess = (msg) => { setSuccessMessage(msg); setTimeout(() => setSuccessMessage(''), 3000); };

  const toggleStudent = (id) => {
    setSelectedStudents(prev => {
      if (prev.includes(id)) return prev.filter(sid => sid !== id);
      if (prev.length >= SELECTION_LIMIT) { showError(`Max ${SELECTION_LIMIT} students.`); return prev; }
      return [...prev, id];
    });
  };

  const handleAiAnalysis = () => {
    if (selectedStudents.length === 0) return;
    const payload = { user_id: userDetails.user_id, student_ids: JSON.stringify(selectedStudents), date_from: aiDateFrom, date_to: aiDateTo };
    postRequest('/bulk-ai-report', payload, (response) => {
      if (response.data?.status === 1) navigate('/counsellor/ai-chat', { state: { reports: response.data.data, fromReport: true } });
      else showError("AI Analysis failed");
    });
  };

  const handleBulkAssign = () => {
    if (!bulkLabel) return showError("Select a label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      center_id: centerId,
      label_id: bulkLabel
    };
    postRequest('/assign-student-center-label', payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(data.message || 'Students assigned successfully');
        setIsBulkAssignOpen(false);
        setSelectedStudents([]);
        fetchStudents(1, false);
      } else {
        showError(data?.message || 'Failed to assign students');
      }
    });
  };

  const handleToggleNotifications = (enable) => {
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      status: enable ? 1 : 0
    };
    
    postRequest('/toggle-mentee-notification', payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(data.message || `Notifications ${enable ? 'enabled' : 'disabled'} successfully`);
        
        // Update local state for instant feedback
        setStudents(prev => prev.map(student => 
          selectedStudents.includes(student.id) 
            ? { ...student, notificationStatus: enable ? 1 : 0 } 
            : student
        ));
        
        setIsNotificationModalOpen(false);
        setSelectedStudents([]);
      } else {
        showError(data?.message || 'Failed to update notification settings');
      }
    });
  };

  const handleSingleAssign = () => {
    if (!editLabel) return showError("Select a label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: [editingStudent.id],
      center_id: centerId,
      label_id: editLabel
    };
    postRequest('/assign-student-center-label', payload, (res) => {
      const data = res.data;
      if (data?.status === 1) {
        showSuccess(data.message || 'Student updated successfully');
        setEditingStudent(null);
        fetchStudents(1, false);
      } else {
        showError(data?.message || 'Failed to update student');
      }
    });
  };

  return (
    <div className="min-h-screen bg-background font-sans pb-[84px]">
      <AnimatePresence>
        {errorMessage && (<motion.div initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} exit={{opacity:0}} className="fixed top-24 left-0 right-0 z-[100] flex justify-center"><div className="bg-error-container text-on-error-container px-6 py-3 rounded-2xl shadow-lg font-bold text-sm border border-hairline">{errorMessage}</div></motion.div>)}
        {successMessage && (<motion.div initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} exit={{opacity:0}} className="fixed top-24 left-0 right-0 z-[100] flex justify-center"><div className="bg-secondary-container text-on-secondary-container px-6 py-3 rounded-2xl shadow-lg font-bold text-sm border border-hairline">{successMessage}</div></motion.div>)}
      </AnimatePresence>

      <div className="max-w-md mx-auto">
        <header className="flex items-center justify-between gap-4 px-gutter pt-10 pb-3 sticky top-0 bg-surface/80 backdrop-blur-md z-20 border-b border-hairline">
          <button onClick={() => navigate(-1)} className="flex items-center gap-2 min-w-0 text-primary hover:opacity-80 transition-opacity">
            <span className="material-symbols-outlined shrink-0">arrow_back</span>
            <h1 className="font-serif-header text-[22px] font-medium text-tertiary truncate">{groupName} Mentees</h1>
          </button>
          <button onClick={() => setSelectedStudents([])} className="shrink-0 font-bold text-[14px] tracking-wide text-primary hover:opacity-80 transition-opacity">{selectedStudents.length > 0 ? 'Clear' : ''}</button>
        </header>

        <div className="bg-secondary-container text-on-secondary-container p-4 rounded-2xl mx-gutter mt-4 text-center text-[14px] font-medium">
          To add a new member, please go to the <span className="font-bold">View Mentees</span> option in the Analytics bar.
        </div>

        <div className="px-container-padding pt-6">
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors">search</span>
            <input type="text" placeholder="Search mentees..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-surface-container-low border border-hairline rounded-full py-3.5 pl-12 pr-6 text-[15px] outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline-variant" />
          </div>
        </div>

        <div className="px-container-padding pt-4 pb-4 flex gap-2 overflow-x-auto hide-scrollbar">
          <button onClick={() => setSelectedLabel('All')} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-bold text-[13px] tracking-wide transition-all duration-200 ${selectedLabel === 'All' ? 'bg-primary-container text-white shadow-sm' : 'bg-surface-container-lowest border border-hairline text-on-surface-variant hover:bg-surface-container'}`}>
            All Labels
          </button>

          <button onClick={() => setSelectedLabel('un-categorized')} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-bold text-[13px] tracking-wide transition-all duration-200 ${selectedLabel === 'un-categorized' ? 'bg-secondary-container text-on-secondary-container shadow-sm' : 'bg-surface-container-lowest border border-hairline text-on-surface-variant hover:bg-surface-container'}`}>
            Uncategorised
          </button>

          {labels.map(l => (
             <button key={l.id} onClick={() => setSelectedLabel(l.id)} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-bold text-[13px] tracking-wide transition-all duration-200 ${selectedLabel === l.id ? 'bg-primary-container text-white shadow-sm' : 'bg-surface-container-lowest border border-hairline text-on-surface-variant hover:bg-surface-container'}`}>
               {l.name}
             </button>
          ))}
        </div>

        <main className="px-container-padding mt-2 space-y-3">
          {students.map(student => {
            const isSelected = selectedStudents.includes(student.id);
            return (
            <div key={student.id} onClick={() => toggleStudent(student.id)} className={`flex items-center justify-between p-4 bg-surface-container-lowest rounded-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] cursor-pointer transition-all active:scale-[0.98] border ${isSelected ? 'border-primary-container bg-primary-fixed/20' : 'border-hairline'}`}>
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-secondary-fixed-dim shrink-0">
                  <img src={student.avatar} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-[16px] text-on-surface flex items-center gap-2 truncate">
                    {student.name}
                    {student.notificationStatus === 1 && (
                      <span className="material-symbols-outlined text-[18px] text-primary shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>notifications_active</span>
                    )}
                  </h3>
                  <p className="text-[12px] text-outline font-medium truncate">{student.label}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button onClick={(e) => { e.stopPropagation(); navigate(`/counsellor/mentee/${student.id}`, { state: { student } }); }} className="material-symbols-outlined text-outline hover:text-primary transition-colors">visibility</button>
                <button onClick={(e) => { e.stopPropagation(); setEditingStudent(student); setEditLabel(student.label_id); }} className="material-symbols-outlined text-outline hover:text-primary transition-colors">edit</button>
                <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-primary border-primary' : 'border-outline-variant'}`}>
                  {isSelected && <span className="material-symbols-outlined text-[18px] text-white">check</span>}
                </div>
              </div>
            </div>
          );})}
          <div ref={observerTarget} className="h-10" />
        </main>
      </div>

      {/* Premium Bottom Bar — draggable up/down to reveal hidden students */}
      <AnimatePresence>
        {selectedStudents.length > 0 && (
          <motion.div
            drag="y"
            dragConstraints={{ top: -340, bottom: 0 }}
            dragElastic={0.08}
            dragMomentum={false}
            initial={{ y: 200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 200, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed bottom-[84px] left-0 right-0 max-w-md mx-auto z-40 px-4 touch-none select-none"
          >
            <div className="saffron-gradient rounded-[32px] shadow-2xl shadow-primary/30 ring-1 ring-white/20 w-full relative">
              {/* Drag handle pill */}
              <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing">
                <div className="w-10 h-1.5 rounded-full bg-white/40" />
              </div>
              <div className="px-5 pb-5 pt-2">
                <div className="flex justify-between items-center mb-4 text-white px-2">
                  <span className="font-extrabold text-[15px]">Selected: {selectedStudents.length} Students</span>
                  <button onClick={() => setSelectedStudents([])} className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center touch-auto material-symbols-outlined text-[20px]">close</button>
                </div>
                <div className="flex gap-3 mb-3">
                  <button onClick={() => setIsAiAnalysisModalOpen(true)} className="touch-auto flex-[2] bg-white text-primary rounded-2xl py-3.5 font-black text-[15px] flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[20px]">psychology</span>AI Analysis</button>
                  <button onClick={() => setIsNotificationModalOpen(true)} className="touch-auto flex-1 bg-white/20 text-white rounded-2xl py-3.5 font-bold text-[14px] flex items-center justify-center gap-2 hover:bg-white/30 active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[20px]">notifications</span>Alerts</button>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setIsBulkAssignOpen(true)} className="touch-auto flex-1 bg-white/15 text-white rounded-2xl py-3.5 font-bold text-[14px] flex items-center justify-center gap-2 hover:bg-white/25 active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[20px]">assignment_ind</span>Change Label</button>
                  <button onClick={() => setIsDownloadModalOpen(true)} className="touch-auto flex-1 bg-white/15 text-white rounded-2xl py-3.5 font-bold text-[14px] flex items-center justify-center gap-2 hover:bg-white/25 active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[20px]">ios_share</span>Export</button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals Bundle */}
      <AnimatePresence>

        {isNotificationModalOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center" onClick={()=>setIsNotificationModalOpen(false)}>
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest w-full max-w-md p-10 rounded-t-2xl border-t border-hairline">
               <div className="w-16 h-16 bg-secondary-container rounded-3xl flex items-center justify-center mb-6">
                 <span className="material-symbols-outlined text-[32px] text-primary">notifications</span>
               </div>
               <h2 className="text-2xl font-serif-header font-medium text-tertiary mb-2">Performance Alerts</h2>
               <p className="text-outline font-bold mb-8 text-[15px] leading-relaxed">
                 Receive push notifications when these {selectedStudents.length} students miss their sadhana or fall below their target average.
               </p>
               <div className="space-y-4">
                  <button onClick={() => handleToggleNotifications(true)} className="w-full saffron-gradient text-white py-5 rounded-2xl font-black shadow-xl shadow-primary/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3">
                    <span className="material-symbols-outlined text-[22px]">check</span>
                    Enable Notifications
                  </button>
                  <button onClick={() => handleToggleNotifications(false)} className="w-full bg-surface-container text-on-surface py-5 rounded-2xl font-black active:scale-[0.98] transition-all">
                    Disable Notifications
                  </button>
                  <button onClick={()=>setIsNotificationModalOpen(false)} className="w-full py-4 text-outline font-bold">Maybe Later</button>
               </div>
            </motion.div>
          </motion.div>
        )}


        {isAiAnalysisModalOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center">
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} className="bg-surface-container-lowest w-full max-w-md p-10 rounded-t-2xl border-t border-hairline">
               <h2 className="text-2xl font-serif-header font-medium text-tertiary mb-2">AI Analysis Setup</h2>
               <p className="text-outline font-bold mb-6">Analyzing {selectedStudents.length} students</p>

               <div className="flex gap-2 overflow-x-auto pb-4 mb-6 hide-scrollbar">
                  {students.filter(s => selectedStudents.includes(s.id)).map(s => (
                    <div key={s.id} className="flex flex-col items-center min-w-[60px]">
                      <img src={s.avatar} className="w-10 h-10 rounded-full border-2 border-secondary-fixed-dim object-cover" />
                      <span className="text-[10px] font-bold mt-1 text-outline truncate w-full text-center">{s.name.split(' ')[0]}</span>
                    </div>
                  ))}
               </div>

               <div className="space-y-6">
                  <div><label className="text-[10px] font-black uppercase text-outline mb-2 block tracking-widest">Date From</label><input type="date" value={aiDateFrom} onChange={e=>setAiDateFrom(e.target.value)} className="w-full p-4 bg-surface-container-low border border-hairline rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20" /></div>
                  <div><label className="text-[10px] font-black uppercase text-outline mb-2 block tracking-widest">Date To</label><input type="date" value={aiDateTo} onChange={e=>setAiDateTo(e.target.value)} className="w-full p-4 bg-surface-container-low border border-hairline rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20" /></div>
                  <button onClick={handleAiAnalysis} className="w-full saffron-gradient text-white py-5 rounded-2xl font-black shadow-xl shadow-primary/20">Generate AI Insights</button>
                  <button onClick={()=>setIsAiAnalysisModalOpen(false)} className="w-full py-4 text-outline font-bold">Close</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {isBulkAssignOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center" onClick={()=>setIsBulkAssignOpen(false)}>
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest w-full max-w-md p-10 rounded-t-2xl border-t border-hairline">
               <h2 className="text-2xl font-serif-header font-medium text-tertiary mb-2">Move Students</h2>
               <p className="text-outline font-bold mb-8">Update labels for {selectedStudents.length} students</p>
               <div className="space-y-6">
                  <select value={bulkLabel} onChange={e=>setBulkLabel(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20">
                    <option value="">Select Target Label</option>
                    {labels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button onClick={handleBulkAssign} className="w-full saffron-gradient text-white py-5 rounded-2xl font-black shadow-xl shadow-primary/20">Confirm Move</button>
                  <button onClick={()=>setIsBulkAssignOpen(false)} className="w-full py-4 text-outline font-bold">Cancel</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {editingStudent && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center" onClick={()=>setEditingStudent(null)}>
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest w-full max-w-md p-10 rounded-t-2xl border-t border-hairline">
               <h2 className="text-2xl font-serif-header font-medium text-tertiary mb-2">{editingStudent.name}</h2>
               <p className="text-outline font-bold mb-8">Change Label within Group</p>
               <div className="space-y-6">
                  <select value={editLabel} onChange={e=>setEditLabel(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary/20">
                    <option value="">Select Label</option>
                    {labels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button onClick={handleSingleAssign} className="w-full saffron-gradient text-white py-5 rounded-2xl font-black shadow-xl shadow-primary/20">Update Label</button>
                  <button onClick={()=>setEditingStudent(null)} className="w-full py-4 text-outline font-bold">Cancel</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {isDownloadModalOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setIsDownloadModalOpen(false)} className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center">
             <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest w-full max-w-md p-10 rounded-t-2xl border-t border-hairline">
                <h2 className="text-2xl font-serif-header font-medium text-tertiary mb-8">Export Students</h2>
                <div className="space-y-3">
                   {['Excel (.xls)', 'CSV (.csv)', 'Print PDF'].map(f => (
                     <button key={f} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-bold flex items-center justify-between group hover:bg-secondary-container transition-colors">
                        <span className="text-on-surface group-hover:text-on-secondary-container">{f}</span>
                        <span className="material-symbols-outlined text-outline">description</span>
                     </button>
                   ))}
                   <button onClick={()=>setIsDownloadModalOpen(false)} className="w-full py-6 text-outline font-bold">Close</button>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <CounsellorBottomNavigation />
    </div>
  );
};

export default GroupMenteesList;
