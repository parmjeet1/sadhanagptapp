import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const EditPersonalInfoModal = ({ isOpen, onClose, userInfo, onSave }) => {
  const [name, setName] = useState(userInfo.name);
  const [mobile, setMobile] = useState(userInfo.mobile);

  useEffect(() => {
    setName(userInfo.name);
    setMobile(userInfo.mobile);
  }, [userInfo, isOpen]);

  const handleSave = () => {
    if (name.trim() && mobile.trim()) {
      onSave({ name, mobile });
    }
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
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-sm z-[200]"
          />

          {/* Modal */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed bottom-0 left-0 right-0 z-[201] flex justify-center"
          >
            <div className="w-full max-w-md bg-surface-container-lowest border border-hairline rounded-t-2xl p-8 pb-12 shadow-[0px_10px_30px_rgba(42,30,22,0.05)]">
              {/* Drag Handle / Close Touch Area */}
              <div
                onClick={onClose}
                className="w-full flex justify-center mb-8 cursor-pointer group"
              >
                <div className="w-12 h-1.5 bg-hairline rounded-full group-hover:bg-outline/40 transition-colors" />
              </div>

              <h2 className="font-serif-header text-[24px] text-tertiary mb-2 tracking-tight">Edit Info</h2>
              <p className="text-[14px] font-medium text-outline mb-8 tracking-tight leading-relaxed">
                Update your name and mobile number below.
              </p>

              <div className="space-y-6">
                {/* Name Field */}
                <div className="space-y-2">
                  <label className="text-label-sm text-outline uppercase tracking-widest ml-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-surface-container-low text-tertiary font-bold text-[16px] rounded-xl py-4 px-6 outline-none border border-hairline focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all placeholder:text-outline/50"
                  />
                </div>

                {/* Mobile Field */}
                <div className="space-y-2">
                  <label className="text-label-sm text-outline uppercase tracking-widest ml-1">Mobile Phone</label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full bg-surface-container-low text-tertiary font-bold text-[16px] rounded-xl py-4 px-6 outline-none border border-hairline focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-all placeholder:text-outline/50"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    onClick={onClose}
                    className="flex-1 py-4 rounded-full bg-surface-container-lowest border border-hairline text-tertiary font-black text-[15px] hover:bg-surface-container-low transition-all uppercase tracking-widest flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                    Cancel
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={!name.trim() || !mobile.trim()}
                    className="flex-[2] py-4 rounded-full saffron-gradient text-white font-black text-[15px] shadow-[0px_10px_30px_rgba(42,30,22,0.05)] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale uppercase tracking-widest flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[20px]">check</span>
                    Save Changes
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

export default EditPersonalInfoModal;
