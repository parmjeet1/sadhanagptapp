import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import CounsellorBottomNavigation from '../../components/counsellor/CounsellorBottomNavigation';
import NotificationsPanel from '../../components/shared/NotificationsPanel';
import AddGroupModal from '../../components/shared/AddGroupModal';
import ReportSettingsModal from '../../components/counsellor/ReportSettingsModal';
import { useOutletContext } from 'react-router-dom';
import { postRequest, getRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';

const CounsellorAnalytics = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddGroupOpen, setIsAddGroupOpen] = useState(false);
  const [isLabelsModalOpen, setIsLabelsModalOpen] = useState(false);
  const [groups, setGroups] = useState([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [isLoadingLabels, setIsLoadingLabels] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, total_page: 1, total: 0 });
  const [irregularCount, setIrregularCount] = useState(0);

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

  const [selectedGroupForLabels, setSelectedGroupForLabels] = useState('');
  const [groupLabels, setGroupLabels] = useState({});
  const [newLabelName, setNewLabelName] = useState('');

  const fetchLabels = useCallback((centerId) => {
    if (!centerId) return;
    setIsLoadingLabels(true);
    getRequest('/lable-list', { user_id: userDetails.user_id, center_id: centerId }, (response) => {
      const res = response.data;
      if (res && res.code === 200 && Array.isArray(res.data)) {
        setGroupLabels(prev => ({
          ...prev,
          [centerId]: res.data.map(l => ({ id: l.label_id, name: l.label_name }))
        }));
      }
      setIsLoadingLabels(false);
    });
  }, [userDetails.user_id]);

  useEffect(() => {
    if (isLabelsModalOpen && selectedGroupForLabels) {
      fetchLabels(selectedGroupForLabels);
    }
  }, [selectedGroupForLabels, isLabelsModalOpen, fetchLabels]);

  const fetchGroups = async (page = 1) => {
    try {
      setIsLoadingGroups(true);
      const payload = {
        user_id: userDetails.user_id,
        page_no: page
      };

      getRequest('/group-list', payload, (response) => {
        const res = response.data;
        if (res && res.code === 200 && Array.isArray(res.data)) {
          const fetchedGroups = res.data.map(g => ({
            id: g.center_id,
            name: g.name,
            members: g.total_student || 0,
            status: g.city || 'Active',
            image: '/group.jpg',
            statusIcon: '⚡',
            iconColor: 'bg-blue-500'
          }));

          setGroups(fetchedGroups);
          setPagination({
            page: page,
            total_page: res.total_page || 1,
            total: res.total || 0
          });

          if (fetchedGroups.length > 0 && !selectedGroupForLabels) {
            setSelectedGroupForLabels(fetchedGroups[0].id);
          }
        }
        setIsLoadingGroups(false);
      });
    } catch (error) {
      console.error("Error fetching groups:", error);
      setIsLoadingGroups(false);
    }
  };

  React.useEffect(() => {
    if (userDetails?.user_id) {
      fetchGroups(1);

      // Fetch irregular mentees count
      getRequest('/irregular-mentees', { user_id: userDetails.user_id }, (response) => {
        if (response.data?.status === 1 || response.data?.code === 200) {
          const total = response.data.total || (Array.isArray(response.data.data) ? response.data.data.length : 0);
          setIrregularCount(total);
        }
      });
    }
  }, [userDetails?.user_id]);

  const handleAddGroup = async (newGroupData) => {
    try {
      const payload = {
        user_id: userDetails.user_id,
        name: newGroupData.name,
        city: newGroupData.city
      };

      postRequest('/add-new-group', payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === 'success') {
          fetchGroups(1); // Refresh the list from server
          setIsAddGroupOpen(false);
          toast.success(message);
        } else {
          toast.error(message);
        }
      });
    } catch (error) {
      console.error("Error adding group:", error);
      toast.error("Failed to add group");
    }
  };

  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="min-h-screen bg-background font-sans pb-28 relative overflow-x-hidden text-on-surface">
      {/* Devotional atmosphere */}
      <div className="paper-grain" />
      <div className="golden-glow pointer-events-none fixed inset-x-0 top-0 h-72 z-0" />

      <div className="relative z-10 w-full max-w-md mx-auto">

        {/* Top App Bar */}
        <header className="sticky top-0 z-40 flex justify-between items-center px-6 py-4 bg-surface/80 backdrop-blur-md border-b border-hairline">
          <div className="flex flex-col">
            <h1 className="font-headline-md text-headline-md-mobile text-tertiary tracking-tight">
              Hare Krishna, {userDetails.name.split(' ')[0]}
            </h1>
            <p className="font-label-sm text-label-sm text-on-surface-variant">{todayLabel}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowNotifications(true)}
              className="relative w-10 h-10 flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:opacity-80 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined">notifications</span>
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 rounded-full bg-error border-2 border-surface"></span>
            </button>
            <button
              onClick={() => setIsSettingsOpen(true)}
              title="Report Settings"
              className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:opacity-80 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined">settings</span>
            </button>
          </div>
        </header>

        <main className="px-6 mt-6 space-y-8">

          {/* Hero CTA Card - View Mentees */}
          <section>
            <div
              onClick={() => navigate('/counsellor/mentees')}
              className="saffron-gradient rounded-2xl p-6 shadow-saffron flex items-center justify-between text-white group cursor-pointer active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined fill text-white text-3xl">group</span>
                </div>
                <div>
                  <h2 className="font-headline-md text-headline-md-mobile">View Mentees</h2>
                  <p className="font-label-sm text-label-sm opacity-90">Monitor spiritual progress &amp; reports</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-3xl group-hover:translate-x-1 transition-transform shrink-0">chevron_right</span>
            </div>
          </section>

          {/* Quick Actions Grid - Rewards & Manage Labels */}
          <section className="grid grid-cols-2 gap-4">
            <div
              onClick={() => navigate('/counsellor/rewards')}
              className="bg-surface-container-lowest border border-hairline rounded-2xl p-5 shadow-paper flex flex-col items-center justify-center text-center gap-3 hover:bg-surface-container-low transition-colors cursor-pointer active:scale-[0.98]"
            >
              <div className="w-12 h-12 rounded-full bg-primary-fixed flex items-center justify-center">
                <span className="material-symbols-outlined text-primary text-3xl">emoji_events</span>
              </div>
              <span className="font-label-md text-label-md text-on-surface">Rewards</span>
            </div>

            <div
              onClick={() => setIsLabelsModalOpen(true)}
              className="bg-surface-container-lowest border border-hairline rounded-2xl p-5 shadow-paper flex flex-col items-center justify-center text-center gap-3 hover:bg-surface-container-low transition-colors cursor-pointer active:scale-[0.98]"
            >
              <div className="w-12 h-12 rounded-full bg-secondary-fixed flex items-center justify-center">
                <span className="material-symbols-outlined text-primary text-3xl">label</span>
              </div>
              <span className="font-label-md text-label-md text-on-surface">Manage Labels</span>
            </div>
          </section>

          {/* Alert Card - Irregular Mentees - ONLY SHOW IF COUNT > 0 */}
          {irregularCount > 0 && (
            <section>
              <div
                onClick={() => navigate('/counsellor/irregular-mentees')}
                className="bg-error-container text-on-error-container rounded-2xl p-4 flex items-start gap-4 shadow-paper border border-hairline border-l-4 border-l-error cursor-pointer active:scale-[0.98] transition-transform group"
              >
                <div className="text-error mt-0.5 shrink-0">
                  <span className="material-symbols-outlined fill">error</span>
                </div>
                <div className="flex-1">
                  <h3 className="font-label-md text-label-md font-bold uppercase tracking-wider">Mentee Alerts</h3>
                  <p className="font-body-md text-body-md mt-1">
                    <span className="font-bold text-error">{irregularCount} mentees</span> need attention today.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-center shrink-0">
                  <span className="w-2 h-2 bg-error rounded-full animate-pulse" />
                  <button className="bg-error text-on-error rounded-full px-4 py-1 text-xs font-bold">Review</button>
                </div>
              </div>
            </section>
          )}

          {/* Sub Counsellors Card */}
          <section>
            <div
              onClick={() => navigate('/counsellor/sub-counsellors')}
              className="bg-surface-container-lowest border border-hairline rounded-2xl p-5 shadow-paper flex items-center justify-between hover:border-primary transition-colors cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-secondary">groups_2</span>
                </div>
                <div>
                  <h4 className="font-label-md text-label-md text-on-surface">Sub Counsellors</h4>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">Manage team &amp; assignments</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline-variant">chevron_right</span>
            </div>
          </section>

          {/* Referral Card - Invite Students */}
          <section>
            <div className="bg-tertiary text-white rounded-2xl p-5 shadow-paper">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined">share</span>
                </div>
                <div>
                  <h3 className="font-headline-md text-headline-md-mobile">Invite Students</h3>
                  <p className="font-label-sm text-label-sm opacity-90">Share your referral link</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    const encoded = btoa(userDetails.user_id);
                    const link = `https://sadhanagpt.com?ref=${encoded}`;
                    navigator.clipboard.writeText(link).then(() => {
                      toast.success("Referral link copied!");
                    }).catch(() => {
                      toast.error("Failed to copy link");
                    });
                  }}
                  className="flex-1 bg-white/20 hover:bg-white/30 text-white font-label-md text-label-md py-3 px-4 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-lg">link</span>
                  Copy Link
                </button>
                <button
                  onClick={() => {
                    const encoded = btoa(userDetails.user_id);
                    const link = `https://sadhanagpt.com?ref=${encoded}`;
                    if (navigator.share) {
                      navigator.share({
                        title: 'Join SadhanaGPT',
                        text: 'Track your spiritual progress with SadhanaGPT! Join using my referral link:',
                        url: link
                      }).catch(() => { });
                    } else {
                      navigator.clipboard.writeText(link).then(() => {
                        toast.success("Link copied (sharing not supported on this device)");
                      });
                    }
                  }}
                  className="flex-1 bg-white text-tertiary font-label-md text-label-md py-3 px-4 rounded-xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-lg">ios_share</span>
                  Share
                </button>
              </div>
            </div>
          </section>

          {/* My Groups Section */}
          <section className="space-y-4">
            <div className="flex justify-between items-end">
              <h2 className="font-headline-md text-headline-md-mobile text-on-surface">My Groups</h2>
              <button
                onClick={() => setIsAddGroupOpen(true)}
                className="flex items-center gap-1 text-primary font-label-md text-label-md hover:underline active:scale-95 transition-transform"
              >
                <span className="material-symbols-outlined text-lg">add_circle</span>
                Create New
              </button>
            </div>

            <div className="space-y-3">
              {isLoadingGroups ? (
                <div className="flex flex-col items-center justify-center pt-10 gap-3">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-on-surface-variant font-label-md">Loading groups...</p>
                </div>
              ) : groups.length > 0 ? (
                groups.map(group => (
                  <div
                    key={group.id}
                    onClick={() => navigate('/counsellor/group-mentees', { state: { groupName: group.name, centerId: group.id } })}
                    className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 shadow-paper flex items-center justify-between hover:border-primary transition-colors cursor-pointer active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl bg-surface-container-high overflow-hidden flex items-center justify-center shrink-0">
                        <img src={group.image} alt={group.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-label-md text-label-md text-on-surface whitespace-nowrap overflow-hidden text-ellipsis">{group.name}</h4>
                        <p className="font-label-sm text-label-sm text-on-surface-variant mt-0.5">{group.members} Members • {group.status}</p>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-outline-variant shrink-0">chevron_right</span>
                  </div>
                ))
              ) : (
                <div className="text-center pt-6">
                  <p className="text-on-surface font-label-md text-lg">No groups found</p>
                  <p className="text-on-surface-variant text-sm font-label-sm">Create your first group to get started</p>
                </div>
              )}

              {/* Add a spiritual cohort */}
              {!isLoadingGroups && (
                <button
                  onClick={() => setIsAddGroupOpen(true)}
                  className="w-full border-2 border-dashed border-hairline rounded-2xl p-6 flex flex-col items-center justify-center text-outline-variant hover:text-primary hover:border-primary transition-all duration-300 active:scale-[0.99]"
                >
                  <span className="material-symbols-outlined text-3xl mb-1">add</span>
                  <span className="font-label-md text-label-md">Add a spiritual cohort</span>
                </button>
              )}
            </div>
          </section>

        </main>

      </div>

      <NotificationsPanel
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
      />

      <ReportSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userDetails={userDetails}
        showToast={showToast}
      />

      <AddGroupModal
        isOpen={isAddGroupOpen}
        onClose={() => setIsAddGroupOpen(false)}
        onSave={handleAddGroup}
      />

      {/* Mentee Labels Modal */}
      <AnimatePresence>
        {isLabelsModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLabelsModalOpen(false)}
              className="fixed inset-0 bg-black/60 z-[60] backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-surface-container-lowest rounded-t-[40px] z-[70] p-8 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="font-headline-md text-headline-md-mobile text-on-surface">Mentee Labels</h2>
                <button
                  onClick={() => setIsLabelsModalOpen(false)}
                  className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="text-[12px] font-bold text-on-surface-variant uppercase tracking-widest mb-3 block">Select Group</label>
                  <div className="relative">
                    <select
                      value={selectedGroupForLabels}
                      onChange={(e) => setSelectedGroupForLabels(e.target.value)}
                      className="w-full bg-surface-container-low border-2 border-transparent focus:border-primary-fixed rounded-2xl py-4 px-5 text-[15px] font-bold text-on-surface appearance-none outline-none transition-all"
                    >
                      {groups.map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                      <span className="material-symbols-outlined">expand_more</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-bold text-on-surface-variant uppercase tracking-widest mb-3 block">Available Labels</label>
                  {isLoadingLabels ? (
                    <div className="flex items-center gap-2 py-4">
                      <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-[13px] text-on-surface-variant font-medium">Updating labels...</span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 mb-6">
                      {(groupLabels[selectedGroupForLabels] || []).map((label, idx) => (
                        <div key={label.id || idx} className="bg-primary-fixed text-on-primary-container px-4 py-2 rounded-full text-[13px] font-bold flex items-center gap-2">
                          {label.name}
                          <button
                            onClick={() => {
                              if (label.id && window.confirm(`Are you sure you want to delete the label "${label.name}"?`)) {
                                postRequest('/delete-lable', { user_id: userDetails.user_id, label_id: label.id }, (response) => {
                                  const { message, type } = processResponse(response.data);
                                  if (type === 'success') {
                                    fetchLabels(selectedGroupForLabels); // Refresh list
                                    toast.success(message);
                                  } else {
                                    toast.error(message);
                                  }
                                });
                              }
                            }}
                            className="text-on-primary-container/50 hover:text-on-primary-container flex items-center"
                          >
                            <span className="material-symbols-outlined text-base">close</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add custom label..."
                      value={newLabelName}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      className="flex-1 bg-surface-container-low rounded-2xl py-4 px-5 text-[15px] font-bold text-on-surface outline-none border-2 border-transparent focus:border-primary-fixed transition-all placeholder:text-on-surface-variant/50"
                    />
                    <button
                      onClick={() => {
                        if (newLabelName.trim() && selectedGroupForLabels) {
                          const payload = {
                            user_id: userDetails.user_id,
                            lable_name: newLabelName.trim(),
                            center_id: selectedGroupForLabels
                          };

                          postRequest('/add-lable', payload, (response) => {
                            const { message, type } = processResponse(response.data);
                            if (type === 'success') {
                              fetchLabels(selectedGroupForLabels); // Refresh list from server
                              setNewLabelName('');
                              setIsLabelsModalOpen(false); // Close modal automatically
                              toast.success(message);
                            } else {
                              toast.error(message);
                            }
                          });
                        } else if (!selectedGroupForLabels) {
                          toast.error("Please select a group first");
                        }
                      }}
                      className="w-14 h-14 bg-primary text-on-primary rounded-2xl flex items-center justify-center shadow-saffron active:scale-95 transition-all shrink-0"
                    >
                      <span className="material-symbols-outlined">add</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="h-4"></div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastState.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-hairline w-max max-w-[90%] ${toastState.type === 'error'
              ? 'bg-error-container text-on-error-container'
              : 'bg-surface-container-lowest text-on-surface'
              }`}
          >
            <span className={`material-symbols-outlined fill ${toastState.type === 'error' ? 'text-error' : 'text-primary'}`}>
              {toastState.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="text-[14px] font-bold truncate">{toastState.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reusable Counsellor Bottom Navigation */}
      <CounsellorBottomNavigation />

    </div>
  );
};

export default CounsellorAnalytics;
