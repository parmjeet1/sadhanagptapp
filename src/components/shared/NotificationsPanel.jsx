import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useOutletContext } from 'react-router-dom';
import { getRequest } from '../../services/api';

const NotificationsPanel = ({ isOpen, onClose }) => {
  const { userDetails } = useOutletContext();
  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const fetchNotifications = (pageNum = 1, append = false) => {
    if (!userDetails?.user_id) return;
    
    if (append) setIsFetchingMore(true);
    else setIsLoading(true);

    const payload = {
      user_id: userDetails.user_id,
      page_no: pageNum
    };

    getRequest('/student-notification-list', payload, (res) => {
      console.log("Notifications API Response:", res);
      const resData = res?.data;
      if (resData && resData.status === 1) {
        const newData = Array.isArray(resData.data) ? resData.data : (resData.data?.data || []);
        
        if (append) {
          setNotifications(prev => [...prev, ...newData]);
        } else {
          setNotifications(newData);
        }

        // Check if there are more for next page
        if (newData.length < 5) setHasMore(false);
        else setHasMore(true);
      }
      setIsLoading(false);
      setIsFetchingMore(false);
    });
  };

  useEffect(() => {
    if (isOpen) {
      setPage(1);
      fetchNotifications(1, false);
    }
  }, [isOpen]);

  const loadMore = (e) => {
    e.stopPropagation();
    if (isFetchingMore || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchNotifications(nextPage, true);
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
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm z-[60]"
          />
          {/* Sliding Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-full max-w-[340px] bg-surface-container-lowest border-l border-hairline rounded-l-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] z-[70] flex flex-col"
          >
            {/* Panel Header */}
            <div className="px-6 py-8 border-b border-hairline flex items-center justify-between bg-surface-container-lowest relative">
              <div>
                <h2 className="text-[22px] font-serif-header text-tertiary tracking-tight">Updates</h2>
                <div className="flex items-center gap-1.5 mt-1">
                   <div className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse"></div>
                   <span className="text-[11px] font-bold text-outline uppercase tracking-widest">Recent Activity</span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container-low text-outline hover:bg-secondary-fixed hover:text-on-surface transition-all active:scale-95"
                aria-label="Close notifications"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Notifications List */}
            <div className="flex-1 overflow-y-auto px-4 py-8 space-y-4 bg-surface-container-low custom-scrollbar">
              {isLoading && page === 1 ? (
                <div className="flex flex-col items-center justify-center pt-20 gap-3">
                   <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                   <p className="text-outline text-[13px] font-bold">Checking for updates...</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="text-center py-20 px-8">
                  <div className="w-16 h-16 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-[32px] text-tertiary/50">notifications</span>
                  </div>
                  <h3 className="text-[15px] font-bold text-outline">All caught up!</h3>
                  <p className="text-[13px] text-outline/70 mt-1">No new notifications at the moment.</p>
                </div>
              ) : (
                <>
                  {notifications.map((notif, idx) => {
                    const isRead = String(notif.status) === '1';
                    const timeStr = notif.created_at ? new Date(notif.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';

                    return (
                      <motion.div
                        key={notif.id || idx}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className={`p-5 rounded-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] border border-hairline ${isRead ? 'bg-surface-container-lowest' : 'bg-primary-fixed/40'} relative group hover:shadow-md transition-all cursor-pointer overflow-hidden`}
                      >
                        {!isRead && <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary-container" />}
                        <div className="flex gap-4">
                          <div className={`flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center ${isRead ? 'bg-secondary-fixed text-outline' : 'bg-primary-fixed text-tertiary'}`}>
                             <span className="material-symbols-outlined text-[20px]">notifications</span>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-start justify-between gap-3">
                               <h3 className={`text-[15px] leading-tight ${isRead ? 'font-bold text-on-surface/70' : 'font-black text-on-surface'}`}>{notif.heading}</h3>
                               {!isRead && <span className="flex-shrink-0 w-2 h-2 rounded-full bg-primary-container mt-1.5"></span>}
                            </div>
                            <p className="text-[13px] text-outline mt-1.5 font-medium leading-relaxed">{notif.description}</p>
                            <div className="mt-2 flex items-center gap-1">
                              <span className="text-[10px] font-bold text-outline/70 uppercase tracking-widest">{timeStr}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {/* Load More Button inside Notifications Panel */}
                  {hasMore && notifications.length >= 5 && (
                    <div className="pt-2 pb-10 flex justify-center">
                       <button
                         onClick={loadMore}
                         disabled={isFetchingMore}
                         className="px-8 py-3 bg-surface-container-lowest border border-hairline rounded-full text-[12px] font-black text-tertiary shadow-[0px_10px_30px_rgba(42,30,22,0.05)] hover:border-primary/30 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
                       >
                         {isFetchingMore ? (
                           <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                         ) : 'Earlier Updates'}
                       </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default NotificationsPanel;
