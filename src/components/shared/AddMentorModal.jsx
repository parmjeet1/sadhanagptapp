import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getRequest } from '../../services/api';

const AddMentorModal = ({ isOpen, onClose, onAdd }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [counselors, setCounselors] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCounselor, setSelectedCounselor] = useState(null);

  // Clear modal state when opened/closed status changes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setCounselors([]);
      setSelectedCounselor(null);
    }
  }, [isOpen]);

  const fetchCounselors = async (searchText) => {
    if (!searchText || searchText.length < 2) {
      setCounselors([]);
      return;
    }

    setIsSearching(true);
    getRequest(`/counsellor-list`, { search_text: searchText }, (response) => {
      const res = response.data;
      if (res && res.data && Array.isArray(res.data)) {
        setCounselors(res.data);
      } else if (Array.isArray(res)) {
        setCounselors(res);
      } else {
        setCounselors([]);
      }
      setIsSearching(false);
    });
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);

    if (selectedCounselor) {
      setSelectedCounselor(null);
    }

    fetchCounselors(value);
  };

  const handleSelectCounselor = (counselor) => {
    setSelectedCounselor(counselor);
    setSearchQuery(counselor.name || counselor.email);
    setCounselors([]);
  };

  const handleAdd = () => {
    // If a specific counselor isn't clicked, we could allow the text as fallback, but typically we want the selected object
    if (selectedCounselor) {
      onAdd(selectedCounselor);
    } else if (searchQuery.trim()) {
      // Fallback: pass raw string like before (for backwards compatibility if no API matches)
      onAdd(searchQuery);
    }
  };

  // Derive avatar initials for search result chips
  const getInitials = (counselor) => {
    const source = (counselor.name || counselor.email || '?').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm z-[100]"
          />

          {/* Modal */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed bottom-0 left-0 right-0 z-[101] flex justify-center"
          >
            <div className="w-full max-w-md bg-surface-container-lowest border border-hairline rounded-t-2xl p-8 pb-12 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              {/* Drag Handle / Close Touch Area */}
              <div
                onClick={onClose}
                className="w-full flex justify-center mb-8 cursor-pointer group"
              >
                <div className="w-12 h-1.5 bg-hairline rounded-full group-hover:bg-primary-fixed-dim transition-colors" />
              </div>

              <h2 className="font-serif-header text-[26px] font-semibold text-tertiary mb-2 tracking-tight">Add Mentor</h2>
              <p className="text-[14px] font-medium text-outline mb-8 tracking-tight leading-relaxed">
                Enter the name or email address of the mentor you'd like to connect with.
              </p>

              <div className="space-y-6">
                <div className="space-y-2 relative">
                  <label className="text-label-sm uppercase tracking-widest text-outline ml-1">Search Mentor</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Name or email address..."
                      value={searchQuery}
                      onChange={handleSearchChange}
                      className="w-full bg-surface-container-low text-tertiary font-semibold text-[16px] rounded-xl py-4 px-6 outline-none border border-hairline focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all placeholder:text-outline/60"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-outline">
                      {isSearching ? (
                        <div className="w-5 h-5 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <span className="material-symbols-outlined text-[24px]">search</span>
                      )}
                    </div>
                  </div>

                  {/* Search Results Dropdown */}
                  {counselors.length > 0 && !selectedCounselor && (
                    <div className="absolute z-50 w-full mt-2 bg-surface-container-lowest border border-hairline rounded-xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] overflow-hidden max-h-[220px] overflow-y-auto">
                      {counselors.map((counselor) => (
                        <div
                          key={counselor.user_id}
                          onClick={() => handleSelectCounselor(counselor)}
                          className="flex items-center gap-3 px-5 py-4 hover:bg-surface-container-low border-b border-hairline last:border-none cursor-pointer group transition-colors"
                        >
                          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center text-[14px] font-semibold">
                            {getInitials(counselor)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-tertiary group-hover:text-primary-container truncate">
                              {counselor.name}
                            </p>
                            <p className="text-[13px] text-outline truncate">
                              {counselor.email}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Selected Indicator */}
                  {selectedCounselor && (
                    <div className="mt-3 flex items-center gap-2 px-4 py-3 bg-surface-container-low border border-hairline rounded-xl text-sm animate-in fade-in slide-in-from-top-1">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#7C9A6E] text-white flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
                      </span>
                      <span className="font-semibold text-tertiary">Mentor Selected</span>
                      <button
                        onClick={() => {
                          setSelectedCounselor(null);
                          setSearchQuery('');
                        }}
                        className="ml-auto text-tertiary hover:text-primary-container font-semibold px-2 py-1 rounded hover:bg-surface-container transition-colors"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    onClick={onClose}
                    className="flex-1 py-4 rounded-full bg-surface-container-lowest border border-hairline text-tertiary font-semibold text-[15px] hover:bg-surface-container-low transition-all uppercase tracking-widest"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAdd}
                    disabled={!searchQuery.trim()}
                    className="flex-[2] py-4 rounded-full saffron-gradient text-white font-semibold text-[15px] shadow-[0px_10px_30px_rgba(42,30,22,0.05)] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale uppercase tracking-widest"
                  >
                    Add Mentor
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default AddMentorModal;
