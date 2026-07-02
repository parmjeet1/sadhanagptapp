import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const NewActivityModal = ({ isOpen, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [trackingType, setTrackingType] = useState('Duration'); // Default select
  const [target, setTarget] = useState('');
  const [period, setPeriod] = useState('AM');
  const [status, setStatus] = useState('0');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trackingTypes = [
    {
      id: 'Count',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline font-bold text-[10px] tracking-wider mb-2">
          123
        </div>
      )
    },
    {
      id: 'Duration',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline mb-2">
          <span className="material-symbols-outlined text-[20px]">schedule</span>
        </div>
      )
    },
    {
      id: 'Time',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline mb-2">
          <span className="material-symbols-outlined text-[20px]">alarm</span>
        </div>
      ) // Reusing icon style from image visually
    },
    {
      id: 'Yes/No',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline mb-2">
          <span className="material-symbols-outlined text-[20px]">check</span>
        </div>
      )
    }
  ];

  const handleSave = async () => {
    // Basic validation
    if (!name.trim()) return;

    setIsSubmitting(true);
    if (onSave) {
      await onSave({
        name: name,
        trackingType: trackingType,
        target: target,
        status: status
      });
    }
    setIsSubmitting(false);

    // Reset form
    setName('');
    setTrackingType('Duration');
    setTarget('');
    setStatus('0');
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
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm z-[80] w-full max-w-md mx-auto"
          />

          {/* Bottom Sheet Modal */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed bottom-0 w-full max-w-md mx-auto bg-surface-container-lowest border border-hairline border-b-0 rounded-t-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] z-[90] flex flex-col"
            style={{
              left: 'auto',
              right: 'max(0px, calc(50% - 224px))'
            }}
          >
            {/* Drag Handle Area - Clickable to close as requested */}
            <div
              className="w-full pt-4 pb-2 flex justify-center sticky top-0 bg-surface-container-lowest rounded-t-2xl z-10 cursor-pointer"
              onClick={onClose}
            >
              <div className="w-10 h-1.5 bg-outline-variant rounded-full"></div>
            </div>

            <div className="px-6 pb-8 pt-2 max-h-[85vh] overflow-y-auto hide-scrollbar space-y-6">
              <h2 className="font-serif-header text-[26px] font-bold text-tertiary">New Activity</h2>

              {/* Name Input */}
              <div className="space-y-2">
                <label className="text-label-sm text-outline uppercase tracking-wider font-bold">Name</label>
                <div className="relative flex items-center">
                  <span className="absolute left-4 text-outline material-symbols-outlined text-[20px]">edit</span>
                  <input
                    type="text"
                    placeholder="e.g. Morning Yoga"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-surface-container-low text-on-surface font-medium text-[15px] rounded-xl py-4 pl-12 pr-4 outline-none border border-hairline focus:border-primary-container focus:ring-2 focus:ring-primary-container/30 placeholder-outline transition-all"
                  />
                </div>
              </div>


              {/* Tracking Type Grid */}
              <div className="space-y-3">
                <label className="text-label-sm text-outline uppercase tracking-wider font-bold">Tracking Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {trackingTypes.map((type) => {
                    const isSelected = trackingType === type.id;
                    return (
                      <button
                        key={type.id}
                        onClick={() => setTrackingType(type.id)}
                        className={`relative flex flex-col items-center justify-center p-5 rounded-xl border-2 transition-all ${
                          isSelected
                            ? 'border-primary-container bg-primary-container/10'
                            : 'border-hairline bg-surface-container-lowest hover:border-secondary-container'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute top-3 right-3 text-primary-container">
                            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                          </div>
                        )}
                        {type.icon}
                        <span className={`text-[14px] font-bold ${isSelected ? 'text-tertiary' : 'text-outline'}`}>
                          {type.id}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Input */}
              {trackingType.toLowerCase() !== 'yes/no' && (
                <div className="space-y-2">
                  <label className="text-label-sm text-outline uppercase tracking-wider font-bold">Target</label>
                  <div className="flex gap-2">
                    <div className="relative flex-grow flex items-center">
                      <span className="absolute left-4 text-outline material-symbols-outlined text-[20px]">flag</span>
                      <input
                        key={trackingType}
                        type={trackingType.toLowerCase() === 'time' ? 'time' : 'number'}
                        min="0"
                        placeholder={
                          trackingType.toLowerCase() === 'count' ? 'Enter target rounds' :
                          trackingType.toLowerCase() === 'duration' ? 'Enter target duration (mins)' :
                          trackingType.toLowerCase() === 'time' ? '05:00' :
                          'Enter target'
                        }
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        className="w-full bg-surface-container-low text-on-surface font-medium text-[15px] rounded-xl py-4 pl-12 pr-4 outline-none border border-hairline focus:border-primary-container focus:ring-2 focus:ring-primary-container/30 placeholder-outline transition-all font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Visibility Options */}
              <div className="space-y-3">
                <label className="text-label-sm text-outline uppercase tracking-wider font-bold flex items-center gap-2">
                  Visibility
                  <div className="group relative flex items-center justify-center w-4 h-4 rounded-full bg-surface-container-low text-outline text-[10px] cursor-help">
                    ?
                    <div className="absolute bottom-full mb-2 w-48 p-2 bg-inverse-surface text-white text-[10px] rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all shadow-lg text-center z-50 normal-case font-medium">
                      Private activities are unlisted and hidden from your mentor completely.
                    </div>
                  </div>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setStatus('0')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                      status === '0'
                        ? 'border-primary-container bg-primary-container/10 text-primary-container'
                        : 'border-hairline bg-surface-container-low text-outline hover:bg-surface-container-low/70'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px] mb-1.5">public</span>
                    <span className="font-bold text-[14px]">Public</span>
                    <span className="text-[10px] font-medium opacity-80 mt-0.5 text-center">Share with Mentor</span>
                  </button>

                  <button
                    onClick={() => setStatus('1')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${
                      status === '1'
                        ? 'border-secondary-container bg-secondary-container/15 text-tertiary'
                        : 'border-hairline bg-surface-container-low text-outline hover:bg-surface-container-low/70'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px] mb-1.5">visibility_off</span>
                    <span className="font-bold text-[14px]">Private</span>
                    <span className="text-[10px] font-medium opacity-80 mt-0.5 text-center">Unlisted / Hidden</span>
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-4 pt-4 pb-4">
                <button
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="flex-1 py-4 text-[15px] font-bold text-outline hover:text-tertiary transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSubmitting}
                  className="flex-[2] py-4 saffron-gradient text-white text-[15px] font-bold rounded-full transition-all active:scale-[0.98] shadow-[0px_10px_30px_rgba(42,30,22,0.05)] flex flex-col items-center justify-center h-[56px] disabled:opacity-70 disabled:active:scale-100"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-[2px] border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    "Save Activity"
                  )}
                </button>
              </div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default NewActivityModal;
