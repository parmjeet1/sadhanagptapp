import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getRequest } from '../../../services/api';
import CounsellorBottomNavigation from '../../../components/counsellor/CounsellorBottomNavigation';

const IrregularMentees = () => {
  const navigate = useNavigate();
  const { userDetails } = useOutletContext();
  const [irregularMentees, setIrregularMentees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchIrregularMentees();
  }, []);

  const fetchIrregularMentees = () => {
    setIsLoading(true);
    getRequest('/irregular-mentees', { user_id: userDetails.user_id }, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        setIrregularMentees(res.data || []);
      } else {
        setError(res?.message || 'Failed to fetch irregular mentees');
      }
      setIsLoading(false);
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md pb-[84px]">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 w-full z-50 flex justify-between items-center px-gutter py-base bg-surface/80 backdrop-blur-md border-b border-hairline">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 flex items-center justify-center hover:opacity-80 transition-opacity duration-200"
            >
              <span className="material-symbols-outlined text-primary">arrow_back</span>
            </button>
            <div className="flex flex-col">
              <h1 className="font-headline-md text-headline-md text-tertiary">Needs Attention</h1>
              <span className="font-label-sm text-label-sm text-outline">
                {irregularMentees.length} {irregularMentees.length === 1 ? 'Mentee' : 'Mentees'} with irregular patterns
              </span>
            </div>
          </div>
          <button className="w-10 h-10 flex items-center justify-center hover:opacity-80 transition-opacity duration-200">
            <span className="material-symbols-outlined text-primary">notifications</span>
          </button>
        </header>

        <main className="px-container-padding py-base relative z-10">
          <AnimatePresence mode="wait">
            {isLoading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center min-h-[530px] text-center space-y-6"
              >
                <div className="w-12 h-12 border-4 border-primary-container border-t-transparent rounded-full animate-spin" />
                <p className="font-headline-md text-headline-md text-primary animate-pulse">
                  Reflecting on sadhana patterns…
                </p>
              </motion.div>
            ) : irregularMentees.length > 0 ? (
              <motion.div
                key="list"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 pt-4"
              >
                {irregularMentees.map((mentee, index) => (
                  <motion.div
                    key={mentee.user_id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => navigate(`/counsellor/mentee/${mentee.user_id}`)}
                    className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 shadow-[0px_10px_30px_rgba(42,30,22,0.05)] flex items-center gap-4 group active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <div className="relative">
                      <div className="w-14 h-14 rounded-xl overflow-hidden border border-hairline">
                        <img
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(mentee.name)}&background=random`}
                          className="w-full h-full object-cover"
                          alt={mentee.name}
                        />
                      </div>
                      <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-error rounded-full border-2 border-surface-container-lowest animate-pulse" />
                    </div>

                    <div className="flex-grow min-w-0">
                      <h3 className="font-headline-md text-on-surface truncate">{mentee.name}</h3>
                      <div className="flex mt-1">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-error-container text-on-error-container border border-error/20">
                          {mentee.irregularity_reason || 'Needs Attention'}
                        </span>
                      </div>
                    </div>

                    <span className="material-symbols-outlined text-outline group-hover:text-primary transition-colors">
                      chevron_right
                    </span>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center min-h-[530px] text-center px-8"
              >
                <div className="w-32 h-32 mb-8 relative flex items-center justify-center">
                  <div className="absolute inset-0 bg-secondary-fixed/30 rounded-full scale-150 blur-3xl" />
                  <div className="relative bg-surface-container-lowest p-6 rounded-full shadow-lg border border-hairline">
                    <span
                      className="material-symbols-outlined text-primary text-6xl"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      spa
                    </span>
                    <div className="absolute -bottom-2 -right-2 bg-secondary text-on-secondary rounded-full w-10 h-10 flex items-center justify-center border-4 border-background shadow-md">
                      <span className="material-symbols-outlined text-2xl">check_circle</span>
                    </div>
                  </div>
                </div>
                <h2 className="font-headline-lg text-headline-lg-mobile text-primary mb-3">Everything's in harmony</h2>
                <p className="font-body-md text-on-surface-variant max-w-xs mx-auto">
                  All your mentees are following their spiritual rhythm beautifully today.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
      <CounsellorBottomNavigation />
    </div>
  );
};

export default IrregularMentees;
