import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CounsellorBottomNavigation from '../../../components/counsellor/CounsellorBottomNavigation';
import { getRequest, postRequest } from '../../../services/api';
import { processResponse } from '../../../utils/apiUtils';

const MenteesList = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [students, setStudents] = useState([]);
  const [centers, setCenters] = useState([]);
  const [labels, setLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('Uncategorized');
  const [selectedLabel, setSelectedLabel] = useState('All');
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isLabelPopupOpen, setIsLabelPopupOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  
  const [editingStudent, setEditingStudent] = useState(null);
  const [editGroup, setEditGroup] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editLabelsList, setEditLabelsList] = useState([]);
  
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkGroup, setBulkGroup] = useState('');
  const [bulkLabel, setBulkLabel] = useState('');
  const [bulkLabelsList, setBulkLabelsList] = useState([]);
  
  const [isAiAnalysisModalOpen, setIsAiAnalysisModalOpen] = useState(false);
  const [aiDateFrom, setAiDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [aiDateTo, setAiDateTo] = useState(new Date().toISOString().split('T')[0]);
  
  const SELECTION_LIMIT = 50;
  const observerTarget = useRef(null);

  const fetchCenters = useCallback(() => {
    getRequest('/group-list', { user_id: userDetails.user_id, page_no: 1 }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setCenters(res.data);
      }
    });
  }, [userDetails.user_id]);

  const fetchLabels = useCallback((centerId, setList, currentVal, setter) => {
    if (!centerId || centerId === 'All') {
      if (setList) setList([]);
      return;
    }
    getRequest('/lable-list', { user_id: userDetails.user_id, center_id: centerId }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        const list = res.data.map(l => ({ id: l.label_id, name: l.label_name }));
        if (setList) setList(list);
        if (setter && list.length > 0 && !list.find(l => l.id === currentVal)) {
           // setter(list[0].id);
        }
      }
    });
  }, [userDetails.user_id]);

  const fetchStudents = useCallback((pageNum = 1, shouldAppend = false) => {
    setIsLoading(true);
    const payload = {
      user_id: userDetails.user_id,
      categroy: selectedGroup === 'Uncategorized' ? 'un-categorized' : (selectedGroup === 'All' ? 'all' : ''),
      page_no: pageNum,
      center_id: (selectedGroup === 'All' || selectedGroup === 'Uncategorized') ? "" : selectedGroup,
      label_id: selectedLabel === 'All' ? "" : selectedLabel,
      search_text: searchQuery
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
          avatar: s.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=random`,
          activities: s.activities || []
        }));
        setStudents(prev => shouldAppend ? [...prev, ...mappedStudents] : mappedStudents);
        setTotalPages(res.total_page || 1);
      }
      setIsLoading(false);
    });
  }, [userDetails.user_id, selectedGroup, selectedLabel, searchQuery]);

  useEffect(() => { fetchCenters(); }, [fetchCenters]);
  useEffect(() => {
    fetchLabels(selectedGroup, setLabels);
    setSelectedLabel('All');
  }, [selectedGroup, fetchLabels]);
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

  useEffect(() => { if (editGroup) fetchLabels(editGroup, setEditLabelsList); }, [editGroup, fetchLabels]);
  useEffect(() => { if (bulkGroup) fetchLabels(bulkGroup, setBulkLabelsList); }, [bulkGroup, fetchLabels]);

  const showError = (msg) => { setErrorMessage(msg); setTimeout(() => setErrorMessage(''), 3000); };
  const showSuccess = (msg) => { setSuccessMessage(msg); setTimeout(() => setSuccessMessage(''), 3000); };

  const toggleStudent = (id) => {
    setSelectedStudents(prev => {
      if (prev.includes(id)) return prev.filter(sid => sid !== id);
      if (prev.length >= SELECTION_LIMIT) { showError(`Max ${SELECTION_LIMIT} students.`); return prev; }
      return [...prev, id];
    });
  };

  const handleBulkAssign = () => {
    //!bulkLabel
    if (!bulkGroup) return showError("Select  group for assignment");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: selectedStudents,
      center_id: bulkGroup,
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

  const handleSingleAssign = () => {
    if (!editGroup || !editLabel) return showError("Select both group and label");
    const payload = {
      user_id: userDetails.user_id,
      student_ids: [editingStudent.id],
      center_id: editGroup,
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

  const handleAiAnalysis = () => {
    if (selectedStudents.length === 0) return showError("Select at least one student");
    if (!aiDateFrom || !aiDateTo) return showError("Select date range");

    const payload = {
      user_id: userDetails.user_id,
      student_ids: JSON.stringify(selectedStudents),
      date_from: aiDateFrom,
      date_to: aiDateTo
    };

    setIsAiAnalysisModalOpen(false);
    postRequest('/bulk-ai-report', payload, (response) => {
      if (response.data?.status === 1) {
        navigate('/counsellor/ai-chat', { state: { reports: response.data.data, fromReport: true } });
      } else {
        showError(response.data?.message || "Failed to generate AI report");
      }
    });
  };

  return (
    <div className="min-h-screen bg-background font-body-md text-on-surface pb-[84px]">
      <AnimatePresence>
        {errorMessage && (<motion.div initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} exit={{opacity:0}} className="fixed top-24 left-0 right-0 z-[100] flex justify-center"><div className="bg-error-container text-on-error-container px-6 py-3 rounded-2xl shadow-lg font-bold text-sm border border-hairline">{errorMessage}</div></motion.div>)}
        {successMessage && (<motion.div initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} exit={{opacity:0}} className="fixed top-24 left-0 right-0 z-[100] flex justify-center"><div className="bg-secondary-container text-on-secondary-container px-6 py-3 rounded-2xl shadow-lg font-bold text-sm border border-hairline">{successMessage}</div></motion.div>)}
      </AnimatePresence>

      <div className="max-w-md mx-auto">
        <header className="flex items-center justify-between px-gutter pt-10 pb-4 sticky top-0 bg-surface/80 backdrop-blur-md z-20 border-b border-hairline">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="material-symbols-outlined text-primary hover:opacity-80 transition-opacity">arrow_back</button>
            <h1 className="font-headline-md text-2xl text-tertiary">All Mentees</h1>
          </div>
          <button onClick={() => selectedStudents.length > 0 ? setSelectedStudents([]) : setSelectedStudents(students.slice(0, SELECTION_LIMIT).map(s=>s.id))} className="text-primary font-label-md text-sm hover:opacity-80 transition-opacity">{selectedStudents.length > 0 ? 'Clear' : 'Select'}</button>
        </header>

        <div className="px-container-padding pt-6 pb-2">
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors">search</span>
            <input type="text" placeholder="Search by name or group..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-surface-container-low border border-hairline rounded-full py-3.5 pl-12 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline-variant" />
          </div>
        </div>

        <div className="px-container-padding pb-4 pt-2 flex gap-2 overflow-x-auto hide-scrollbar">
          <select value={selectedGroup} onChange={(e) => { setSelectedGroup(e.target.value); setSelectedLabel('All'); setLabels([]); }} className={`shrink-0 rounded-full px-5 py-2.5 font-label-md text-[13px] outline-none transition-all duration-200 ${selectedGroup !== 'All' && selectedGroup !== 'Uncategorized' ? 'bg-primary-container text-white border border-primary-container shadow-sm' : 'bg-surface-container-lowest border border-hairline text-outline'}`}>
            <option value="Uncategorized">Uncategorized</option>
            <option value="All">All Groups</option>
            {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
          </select>

          <button onClick={() => setSelectedLabel('All')} className={`shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 font-label-md text-[13px] transition-all duration-200 ${selectedLabel === 'All' ? 'bg-primary-container text-white border border-primary-container shadow-sm' : 'bg-surface-container-lowest border border-hairline text-outline hover:bg-surface-container'}`}>
            All Labels
          </button>

          {labels.map(l => (
             <button key={l.id} onClick={() => setSelectedLabel(l.id)} className={`shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 font-label-md text-[13px] transition-all duration-200 ${selectedLabel === l.id ? 'bg-primary-container text-white border border-primary-container shadow-sm' : 'bg-surface-container-lowest border border-hairline text-outline hover:bg-surface-container'}`}>
               {l.name}
             </button>
          ))}
        </div>

        <div className="px-container-padding mt-2 space-y-3">
          {students.map(student => {
            const isSelected = selectedStudents.includes(student.id);
            return (
            <div key={student.id} onClick={() => toggleStudent(student.id)} className={`flex items-center justify-between p-4 bg-surface-container-lowest border rounded-xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] cursor-pointer transition-all active:scale-[0.98] ${isSelected ? 'border-primary-container bg-primary-fixed/20' : 'border-hairline'}`}>
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-secondary-fixed-dim shrink-0">
                  <img src={student.avatar} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-label-md text-[16px] text-on-surface truncate">{student.name}</h3>
                  <p className="font-label-sm text-[12px] text-outline">{student.group} • <span className="text-secondary font-semibold">{student.label}</span></p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button onClick={(e) => { e.stopPropagation(); navigate(`/counsellor/mentee/${student.id}`, { state: { student } }); }} className="material-symbols-outlined text-outline hover:text-primary transition-colors">visibility</button>
                <button onClick={(e) => { e.stopPropagation(); setEditingStudent(student); setEditGroup(student.center_id); setEditLabel(student.label_id); }} className="material-symbols-outlined text-outline hover:text-primary transition-colors">edit</button>
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-primary border-primary' : 'border-outline-variant'}`}>
                  {isSelected && <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                </div>
              </div>
            </div>
            );
          })}
          <div ref={observerTarget} className="h-10" />
        </div>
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
            <div className="saffron-gradient rounded-2xl shadow-2xl shadow-primary/40 ring-1 ring-white/20 w-full relative">
              {/* Drag handle pill */}
              <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing">
                <div className="w-10 h-1.5 rounded-full bg-white/40" />
              </div>
              <div className="px-5 pb-5 pt-2">
                <div className="flex justify-between items-center mb-4 text-white px-2">
                  <span className="font-label-md text-[15px]">Selected: {selectedStudents.length} Students</span>
                  <button onClick={() => setSelectedStudents([])} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center touch-auto material-symbols-outlined text-[18px]">close</button>
                </div>
                <button onClick={() => setIsAiAnalysisModalOpen(true)} className="touch-auto w-full bg-white text-primary rounded-2xl py-3.5 mb-3 font-label-md text-[15px] flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[20px]">psychology</span>AI Analysis</button>
                <div className="flex gap-3">
                  <button onClick={() => setIsBulkAssignOpen(true)} className="touch-auto flex-1 bg-white/20 text-white rounded-2xl py-3.5 font-label-md text-[14px] flex items-center justify-center gap-2 hover:bg-white/30 active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[18px]">assignment_ind</span>Assign</button>
                  <button onClick={() => setIsDownloadModalOpen(true)} className="touch-auto flex-1 bg-white/20 text-white rounded-2xl py-3.5 font-label-md text-[14px] flex items-center justify-center gap-2 hover:bg-white/30 active:scale-[0.98] transition-all"><span className="material-symbols-outlined text-[18px]">ios_share</span>Export</button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals Bundle */}
      <AnimatePresence>
        {isLabelPopupOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setIsLabelPopupOpen(false)} className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center">
             <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest border-t border-hairline w-full max-w-md p-8 rounded-t-2xl shadow-2xl">
                <h2 className="font-headline-md text-2xl text-tertiary mb-6">Select Label</h2>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                   <button onClick={()=>{setSelectedLabel('All'); setIsLabelPopupOpen(false)}} className={`w-full p-4 rounded-2xl text-left font-label-md ${selectedLabel === 'All' ? 'bg-primary-fixed/40 text-primary' : 'bg-surface-container-low text-on-surface'}`}>All Mentees</button>
                   {labels.map(l => <button key={l.id} onClick={()=>{setSelectedLabel(l.id); setIsLabelPopupOpen(false)}} className={`w-full p-4 rounded-2xl text-left font-label-md ${selectedLabel === l.id ? 'bg-primary-fixed/40 text-primary' : 'bg-surface-container-low text-on-surface'}`}>{l.name}</button>)}
                </div>
             </motion.div>
          </motion.div>
        )}

        {isAiAnalysisModalOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center">
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} className="bg-surface-container-lowest border-t border-hairline w-full max-w-md p-10 rounded-t-2xl">
               <h2 className="font-headline-md text-2xl text-tertiary mb-2">AI Analysis Setup</h2>
               <p className="text-outline font-label-md mb-6">Analyzing {selectedStudents.length} students</p>

               <div className="flex gap-2 overflow-x-auto pb-4 mb-6 hide-scrollbar">
                  {students.filter(s => selectedStudents.includes(s.id)).map(s => (
                    <div key={s.id} className="flex flex-col items-center min-w-[60px]">
                      <img src={s.avatar} className="w-10 h-10 rounded-full border border-hairline" />
                      <span className="text-[10px] font-label-md mt-1 text-outline truncate w-full text-center">{s.name.split(' ')[0]}</span>
                    </div>
                  ))}
               </div>

               <div className="space-y-6">
                  <div><label className="text-[10px] font-label-md uppercase text-outline mb-2 block tracking-widest">Date From</label><input type="date" value={aiDateFrom} onChange={e=>setAiDateFrom(e.target.value)} className="w-full p-4 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface" /></div>
                  <div><label className="text-[10px] font-label-md uppercase text-outline mb-2 block tracking-widest">Date To</label><input type="date" value={aiDateTo} onChange={e=>setAiDateTo(e.target.value)} className="w-full p-4 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface" /></div>
                  <button onClick={handleAiAnalysis} className="w-full saffron-gradient text-white py-5 rounded-2xl font-label-md shadow-xl active:scale-[0.98] transition-all">Generate AI Insights</button>
                  <button onClick={()=>setIsAiAnalysisModalOpen(false)} className="w-full py-4 text-outline font-label-md">Close</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {isBulkAssignOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center" onClick={()=>setIsBulkAssignOpen(false)}>
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest border-t border-hairline w-full max-w-md p-10 rounded-t-2xl">
               <h2 className="font-headline-md text-2xl text-tertiary mb-8">Bulk Assignment</h2>
               <div className="space-y-6">
                  <select value={bulkGroup} onChange={e=>setBulkGroup(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface outline-none">
                    <option value="">Select Group</option>
                    {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
                  </select>
                  <select value={bulkLabel} onChange={e=>setBulkLabel(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface outline-none disabled:opacity-50" disabled={!bulkGroup}>
                    <option value="">Select Label</option>
                    {bulkLabelsList.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button onClick={handleBulkAssign} className="w-full saffron-gradient text-white py-5 rounded-2xl font-label-md shadow-xl active:scale-[0.98] transition-all">Update {selectedStudents.length} Students</button>
                  <button onClick={()=>setIsBulkAssignOpen(false)} className="w-full py-4 text-outline font-label-md">Cancel</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {editingStudent && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-md flex items-end justify-center" onClick={()=>setEditingStudent(null)}>
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest border-t border-hairline w-full max-w-md p-10 rounded-t-2xl">
               <h2 className="font-headline-md text-2xl text-tertiary mb-2">{editingStudent.name}</h2>
               <p className="text-outline font-label-md mb-8">Edit Student Assignment</p>
               <div className="space-y-6">
                  <select value={editGroup} onChange={e=>setEditGroup(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface outline-none">
                    <option value="">Select Group</option>
                    {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
                  </select>
                  <select value={editLabel} onChange={e=>setEditLabel(e.target.value)} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-label-md text-on-surface outline-none disabled:opacity-50" disabled={!editGroup}>
                    <option value="">Select Label</option>
                    {editLabelsList.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button onClick={handleSingleAssign} className="w-full saffron-gradient text-white py-5 rounded-2xl font-label-md shadow-xl active:scale-[0.98] transition-all">Save Changes</button>
                  <button onClick={()=>setEditingStudent(null)} className="w-full py-4 text-outline font-label-md">Cancel</button>
               </div>
            </motion.div>
          </motion.div>
        )}

        {isDownloadModalOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setIsDownloadModalOpen(false)} className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center">
             <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} onClick={e=>e.stopPropagation()} className="bg-surface-container-lowest border-t border-hairline w-full max-w-md p-10 rounded-t-2xl">
                <h2 className="font-headline-md text-2xl text-tertiary mb-8">Export Students</h2>
                <div className="space-y-3">
                   {['Excel (.xls)', 'CSV (.csv)', 'Print PDF'].map(f => (
                     <button key={f} className="w-full p-5 bg-surface-container-low border border-hairline rounded-2xl font-label-md flex items-center justify-between group hover:bg-primary-fixed/20 transition-colors">
                        <span className="group-hover:text-primary text-on-surface">{f}</span>
                        <span className="material-symbols-outlined text-outline">description</span>
                     </button>
                   ))}
                   <button onClick={()=>setIsDownloadModalOpen(false)} className="w-full py-6 text-outline font-label-md">Close</button>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CounsellorBottomNavigation />
    </div>
  );
};

export default MenteesList;
