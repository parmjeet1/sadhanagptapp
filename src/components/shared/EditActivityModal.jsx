import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const EditActivityModal = ({ isOpen, onClose, onSave, onDelete, activityToEdit }) => {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [period, setPeriod] = useState('AM');
  const [trackingType, setTrackingType] = useState('Duration');
  const [status, setStatus] = useState('0');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-populate data when modal opens if editing an existing activity
  useEffect(() => {
    if (isOpen && activityToEdit) {
      setName(activityToEdit.title || '');

      // Handle parsing target for AM/PM into 24-hr format if it's a time activity
      if ((activityToEdit.type === 'TIME' || activityToEdit.type === 'time') && typeof activityToEdit.target === 'string') {
        const timeStr = activityToEdit.target.trim();
        if (timeStr.includes(' ')) {
          const [t, p] = timeStr.split(' ');
          let [h, m] = t.split(':');
          if (h === '12') h = p.toUpperCase() === 'AM' ? '00' : '12';
          else if (p.toUpperCase() === 'PM') h = String(parseInt(h, 10) + 12);
          setTarget(`${String(h).padStart(2, '0')}:${m}`);
        } else {
          setTarget(timeStr);
        }
      } else {
        setTarget(activityToEdit.target || '');
      }

      // Example basic mapping (in real app, use enums)
      if (activityToEdit.type === 'COUNT') setTrackingType('Count');
      else if (activityToEdit.type === 'DURATION') setTrackingType('Duration');
      else if (activityToEdit.type === 'TIME') setTrackingType('Time');
      else if (activityToEdit.type === 'YES/NO') setTrackingType('Yes/No');

      setStatus(String(activityToEdit.visibility || '0'));
    }
  }, [isOpen, activityToEdit]);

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
          <span className="material-symbols-outlined text-xl">schedule</span>
        </div>
      )
    },
    {
      id: 'Time',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline mb-2">
          <span className="material-symbols-outlined text-xl">add</span>
        </div>
      )
    },
    {
      id: 'Yes/No',
      icon: (
        <div className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-outline mb-2">
          <span className="material-symbols-outlined text-xl">check</span>
        </div>
      )
    }
  ];

  const handleSave = async () => {
    if (!name.trim()) return;
    setIsSubmitting(true);
    if (onSave) {
      await onSave({
        ...activityToEdit,
        id: activityToEdit.id,
        name: name,
        target: target,
        trackingType: trackingType,
        status: status
      });
    }
    setIsSubmitting(false);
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
            className="fixed bottom-0 w-full max-w-md mx-auto bg-surface-container-lowest border border-hairline rounded-t-2xl shadow-[0px_10px_30px_rgba(42,30,22,0.05)] z-[90] flex flex-col"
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

            <div className="px-6 pb-8 pt-2 max-h-[85vh] overflow-y-auto hide-scrollbar flex flex-col h-full">

              <div className="flex-grow space-y-6">
                <h2 className="font-serif-header text-[24px] font-bold text-tertiary">Edit Activity</h2>

                {/* Name Input */}
                <div className="space-y-2">
                  <label className="font-label-sm text-label-sm text-outline uppercase tracking-wider">Name</label>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-outline flex items-center">
                      <span className="material-symbols-outlined text-xl">edit</span>
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. Morning Yoga"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-surface-container-low text-on-surface font-medium text-[15px] rounded-xl py-4 pl-12 pr-4 outline-none border border-hairline focus:ring-2 focus:ring-primary-container placeholder-outline-variant transition-all cursor-pointer"
                    />
                  </div>
                </div>

                {/* Tracking Type Grid */}
                <div className="space-y-3">
                  <label className="font-label-sm text-label-sm text-outline uppercase tracking-wider">Tracking Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    {trackingTypes.map((type) => {
                      const isSelected = trackingType === type.id;
                      return (
                        <button
                          key={type.id}
                          onClick={() => setTrackingType(type.id)}
                          className={`relative flex flex-col items-center justify-center p-5 rounded-xl border transition-all ${
                            isSelected
                              ? 'border-primary-container bg-surface-container-low'
                              : 'border-hairline bg-surface-container-lowest hover:border-outline-variant'
                          }`}
                        >
                          {isSelected && (
                            <div className="absolute top-3 right-3 text-primary-container flex items-center">
                              <span className="material-symbols-outlined fill text-xl">check_circle</span>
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
                    <label className="font-label-sm text-label-sm text-outline uppercase tracking-wider">Target</label>
                    <div className="flex gap-2">
                      <div className="relative flex-grow flex items-center">
                        <span className="absolute left-4 text-outline flex items-center">
                          <span className="material-symbols-outlined text-xl">flag</span>
                        </span>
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
                          className="w-full bg-surface-container-low text-on-surface font-medium text-[15px] rounded-xl py-4 pl-12 pr-4 outline-none border border-hairline focus:ring-2 focus:ring-primary-container placeholder-outline-variant transition-all cursor-pointer font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Visibility Options */}
                <div className="space-y-3">
                  <label className="font-label-sm text-label-sm text-outline uppercase tracking-wider flex items-center gap-2">
                    Visibility
                    <div className="group relative flex items-center justify-center w-4 h-4 rounded-full bg-surface-container-high text-outline text-[10px] cursor-help">
                      ?
                      <div className="absolute bottom-full mb-2 w-48 p-2 bg-inverse-surface text-inverse-on-surface text-[10px] rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all shadow-[0px_10px_30px_rgba(42,30,22,0.05)] text-center z-50 normal-case font-medium">
                        Private activities are unlisted and hidden from your mentor completely.
                      </div>
                    </div>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setStatus('0')}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                        status === '0'
                          ? 'border-primary-container bg-surface-container-low text-primary'
                          : 'border-hairline bg-surface-container-lowest text-outline hover:border-outline-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xl mb-1.5">public</span>
                      <span className="font-bold text-[14px]">Public</span>
                      <span className="text-[10px] font-medium opacity-80 mt-0.5 text-center">Share with Mentor</span>
                    </button>

                    <button
                      onClick={() => setStatus('1')}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                        status === '1'
                          ? 'border-secondary-container bg-surface-container-low text-secondary'
                          : 'border-hairline bg-surface-container-lowest text-outline hover:border-outline-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xl mb-1.5">visibility_off</span>
                      <span className="font-bold text-[14px]">Private</span>
                      <span className="text-[10px] font-medium opacity-80 mt-0.5 text-center">Unlisted / Hidden</span>
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-4 pt-4 pb-2">
                  <button
                    onClick={onClose}
                    disabled={isSubmitting}
                    className="flex-1 py-4 text-[15px] font-bold text-tertiary bg-surface-container-lowest border border-hairline rounded-full hover:bg-surface-container-low transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={isSubmitting}
                    className="flex-[2] py-4 saffron-gradient text-white text-[15px] font-bold rounded-full transition-all active:scale-[0.98] shadow-[0px_10px_30px_rgba(245,130,32,0.2)] flex flex-col items-center justify-center h-[56px] disabled:opacity-70 disabled:active:scale-100"
                  >
                    {isSubmitting ? (
                      <div className="w-5 h-5 border-[2px] border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </div>

              {/* Bottom Delete Button */}
              <div className="w-full pt-4 mt-2 mb-2 flex justify-center border-t border-hairline">
                <button
                  onClick={() => {
                    if (onDelete) onDelete(activityToEdit?.id);
                  }}
                  className="flex items-center gap-2 bg-error-container text-on-error-container font-bold transition-colors py-2 px-4 rounded-xl hover:opacity-90"
                  aria-label="Delete Activity"
                >
                  <span className="material-symbols-outlined text-xl">delete</span>
                  Delete Activity
                </button>
              </div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default EditActivityModal;
