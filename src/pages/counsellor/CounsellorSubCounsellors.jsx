import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import CounsellorBottomNavigation from '../../components/counsellor/CounsellorBottomNavigation';
import { getRequest } from '../../services/api';

const CounsellorSubCounsellors = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();

  const [subCounsellorList, setSubCounsellorList] = useState([]);
  const [selectedSubCounsellor, setSelectedSubCounsellor] = useState('');
  const [groups, setGroups] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  const observerTarget = useRef(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Fetch sub-counsellor list
  useEffect(() => {
    getRequest('/sub-counsellor-list', { user_id: userDetails.user_id }, (response) => {
      const res = response?.data;
      if (res?.status === 1 && Array.isArray(res.data)) {
        setSubCounsellorList(res.data);
      }
    });
  }, [userDetails.user_id]);

  // Fetch groups based on selected sub-counsellor
  const fetchGroups = useCallback((pageNum = 1, append = false) => {
    if (!selectedSubCounsellor) {
      setGroups([]);
      return;
    }
    setIsLoading(true);
    const payload = {
      user_id: userDetails.user_id,
      sub_counsellor_id: selectedSubCounsellor,
      page_no: pageNum,
      search_text: searchQuery,
      rowSelected: 10
    };

    getRequest('/group-list-sub-counslor', payload, (response) => {
      const res = response?.data;
      if (res?.status === 1 && Array.isArray(res.data)) {
        setGroups(prev => append ? [...prev, ...res.data] : res.data);
        setTotalPages(res.total_page || 1);
      } else {
        if (!append) setGroups([]);
      }
      setIsLoading(false);
    });
  }, [userDetails.user_id, selectedSubCounsellor, searchQuery]);

  useEffect(() => {
    setPage(1);
    fetchGroups(1, false);
  }, [fetchGroups]);

  // Infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !isLoading && page < totalPages) {
        const nextPage = page + 1;
        setPage(nextPage);
        fetchGroups(nextPage, true);
      }
    }, { threshold: 0.1 });
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => { if (observerTarget.current) observer.unobserve(observerTarget.current); };
  }, [page, totalPages, isLoading, fetchGroups]);

  const filteredGroups = groups.filter(g => {
    const name = g.name || g.center_name || '';
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const selectedSCName = subCounsellorList.find(sc => sc.user_id === selectedSubCounsellor)?.name || '';

  return (
    <div className="min-h-screen bg-background font-body-md text-on-surface relative pb-24">

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-4 right-4 z-[100] flex justify-center"
          >
            <div className={`px-6 py-3 rounded-2xl shadow-xl font-bold text-sm text-white ${toast.type === 'error' ? 'bg-error' : 'bg-inverse-surface'}`}>
              {toast.msg}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full max-w-md mx-auto">
        {/* Top App Bar */}
        <header className="sticky top-0 w-full z-50 flex justify-between items-center px-4 py-2 bg-surface/80 backdrop-blur-md border-b border-hairline">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="hover:opacity-80 transition-opacity duration-200"
            >
              <span className="material-symbols-outlined text-primary">arrow_back</span>
            </button>
            <h1 className="font-headline-md text-2xl text-tertiary">Sub-Counsellors</h1>
          </div>
          <button className="hover:opacity-80 transition-opacity duration-200">
            <span className="material-symbols-outlined text-primary">notifications</span>
          </button>
        </header>

        <main className="px-6 pt-6 space-y-6">
          {/* Search & Selection Area */}
          <div className="space-y-4">
            {/* Search Field */}
            <div className="relative">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline">search</span>
              <input
                type="text"
                placeholder="Search by group name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-surface-container-lowest border border-hairline rounded-full focus:ring-2 focus:ring-primary-container focus:border-transparent outline-none font-label-md text-on-surface placeholder:text-outline transition-all"
              />
            </div>

            {/* Sub-Counsellor Selector */}
            <div className="relative">
              <select
                value={selectedSubCounsellor}
                onChange={(e) => setSelectedSubCounsellor(e.target.value)}
                className={`w-full appearance-none font-label-md rounded-xl py-4 pl-5 pr-12 outline-none transition-all cursor-pointer ${
                  selectedSubCounsellor
                    ? 'bg-primary-container text-white border border-primary-container shadow-[0px_10px_30px_rgba(42,30,22,0.05)]'
                    : 'bg-surface-container-lowest border border-hairline text-on-surface'
                }`}
              >
                <option value="">Select Sub-Counsellor</option>
                {subCounsellorList.map(sc => (
                  <option key={sc.user_id} value={sc.user_id}>{sc.name}</option>
                ))}
              </select>
              <span className={`material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none ${selectedSubCounsellor ? 'text-white' : 'text-on-surface'}`}>
                expand_more
              </span>
            </div>
          </div>

          {/* Info Banner (Visible when selected) */}
          {selectedSubCounsellor && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 p-4 bg-secondary-fixed/30 border border-hairline rounded-xl"
            >
              <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
              <p className="text-label-sm text-on-surface-variant">
                <span className="font-bold">{selectedSCName}</span> &bull; Viewing assigned groups
              </p>
            </motion.div>
          )}

          {/* State Containers */}
          <section>
            {!selectedSubCounsellor ? (
              /* DEFAULT STATE: PROMPT */
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                <div className="w-20 h-20 rounded-full bg-surface-container-high flex items-center justify-center border border-hairline">
                  <span className="material-symbols-outlined text-4xl text-outline-variant" style={{ fontWeight: 200 }}>person_search</span>
                </div>
                <div className="space-y-1">
                  <h3 className="font-headline-md text-2xl text-on-surface">Begin Observation</h3>
                  <p className="text-label-sm text-outline px-8">Please select a sub-counsellor from the menu above to review their spiritual circles.</p>
                </div>
              </div>
            ) : isLoading && groups.length === 0 ? (
              /* LOADING STATE */
              <div className="flex flex-col items-center justify-center py-20 space-y-4">
                <div className="relative w-16 h-16">
                  <div className="absolute inset-0 border-4 border-primary/10 rounded-full" />
                  <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
                <p className="font-label-md text-primary animate-pulse italic">Connecting to the spiritual cloud...</p>
              </div>
            ) : filteredGroups.length === 0 ? (
              /* EMPTY STATE */
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                <div className="w-20 h-20 rounded-full bg-surface-container-low flex items-center justify-center border border-dashed border-hairline">
                  <span className="material-symbols-outlined text-4xl text-outline-variant" style={{ fontWeight: 200 }}>potted_plant</span>
                </div>
                <div className="space-y-1">
                  <h3 className="font-headline-md text-2xl text-on-surface">No Groups Found</h3>
                  <p className="text-label-sm text-outline px-8">
                    {selectedSubCounsellor
                      ? 'This counsellor currently has no active groups assigned. New connections will appear here once cultivated.'
                      : 'No groups available'}
                  </p>
                </div>
              </div>
            ) : (
              /* LIST STATE */
              <div className="space-y-4">
                {filteredGroups.map((g, idx) => (
                  <motion.div
                    key={g.center_id || g.id || idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="p-4 bg-surface-container-lowest border border-hairline rounded-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] flex items-center gap-4 group cursor-pointer hover:border-primary hover:bg-surface-container-low transition-all"
                  >
                    {/* Avatar */}
                    <div className="w-16 h-16 rounded-full overflow-hidden flex-shrink-0 border border-hairline">
                      <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(g.name || g.center_name || 'G')}&background=ffdcc6&color=964900&bold=true`}
                        className="w-full h-full object-cover"
                        alt=""
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-grow min-w-0">
                      <h4 className="font-headline-md text-lg font-extrabold text-on-surface truncate">{g.name || g.center_name || '—'}</h4>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <span className="flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-label-md bg-secondary-container text-on-secondary-container">
                          <span className="material-symbols-outlined text-[14px]">groups</span>
                          {g.total_student ?? 0} Students
                        </span>
                        {g.city && (
                          <span className="flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-label-md bg-secondary-container text-on-secondary-container">
                            <span className="material-symbols-outlined text-[14px]">location_on</span>
                            {g.city}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Arrow */}
                    <span className="material-symbols-outlined text-outline group-hover:text-primary transition-colors shrink-0">chevron_right</span>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Infinite Scroll Target */}
            <div ref={observerTarget} className="h-10 flex items-center justify-center">
              {isLoading && groups.length > 0 && (
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              )}
            </div>
          </section>
        </main>
      </div>

      <CounsellorBottomNavigation />
    </div>
  );
};

export default CounsellorSubCounsellors;
