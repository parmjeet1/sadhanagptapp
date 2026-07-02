import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const AddGroupModal = ({ isOpen, onClose, onSave }) => {
  const [groupName, setGroupName] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (!groupName.trim()) {
      setError('Please enter a group name');
      return;
    }
    setError('');
    onSave({ name: groupName, city: city });
    setGroupName('');
    setCity('');
    onClose();
  };

  const handleClose = () => {
    setError('');
    setGroupName('');
    setCity('');
    onClose();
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
            onClick={handleClose}
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm z-50 transition-opacity"
          />

          {/* Modal Content */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(e, info) => {
              if (info.offset.y > 100 || info.velocity.y > 500) {
                handleClose();
              }
            }}
            className="fixed bottom-0 left-0 right-0 w-full max-w-md mx-auto bg-surface-container-lowest border border-hairline rounded-t-2xl z-50 px-6 pb-8 pt-4 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]"
          >
            {/* Drag Handle Base - clickable area */}
            <div
              onClick={handleClose}
              className="w-full h-6 absolute top-0 left-0 flex items-center justify-center cursor-pointer cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1.5 bg-outline-variant rounded-full" />
            </div>

            {/* Header */}
            <div className="flex justify-between items-center mb-6 mt-4">
              <h2 className="text-[20px] font-serif-header text-tertiary tracking-tight">Add New Group</h2>
              <button
                onClick={handleClose}
                className="w-8 h-8 rounded-full bg-surface-container-low border border-hairline flex items-center justify-center text-outline hover:text-tertiary transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-label-sm text-outline uppercase mb-2">Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => {
                    setGroupName(e.target.value);
                    if (e.target.value.trim()) setError('');
                  }}
                  placeholder="Enter group name"
                  className={`w-full bg-surface-container-low border ${error && !groupName.trim() ? 'border-error focus:border-error focus:ring-error/40' : 'border-hairline focus:border-primary focus:ring-primary-container'} rounded-xl px-5 py-3.5 text-[15px] text-tertiary placeholder:text-outline focus:ring-2 outline-none transition-all`}
                />
              </div>

              <div>
                <label className="block text-label-sm text-outline uppercase mb-2">
                  City
                  <span className="ml-1 normal-case text-[12px] font-normal text-outline-variant">(optional)</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter city"
                  className="w-full bg-surface-container-low border border-hairline focus:border-primary focus:ring-primary-container rounded-xl px-5 py-3.5 text-[15px] text-tertiary placeholder:text-outline focus:ring-2 outline-none transition-all"
                />
              </div>

                {/* Error Message */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      className="flex items-center gap-1.5 text-error overflow-hidden"
                    >
                      <span className="material-symbols-outlined text-[16px]">error</span>
                      <span className="text-[13px] font-medium">{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
            </div>

            {/* Actions */}
            <div className="mt-8 space-y-3">
              <button
                onClick={handleSubmit}
                className="w-full py-4 rounded-full saffron-gradient text-white font-bold text-[16px] shadow-[0px_10px_30px_rgba(42,30,22,0.05)] active:scale-[0.98] transition-all"
              >
                Submit
              </button>
              <button
                onClick={handleClose}
                className="w-full py-4 rounded-full bg-surface-container-lowest border border-hairline text-tertiary font-bold text-[16px] active:scale-95 transition-all"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default AddGroupModal;
