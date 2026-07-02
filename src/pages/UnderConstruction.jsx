import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const UnderConstruction = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background font-body-lg flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">

      {/* Decorative Golden-Glow Orbs */}
      <motion.div
        animate={{ x: [0, 40, -20, 0], y: [0, 60, 100, 0], scale: [1, 1.1, 0.9, 1] }}
        transition={{ repeat: Infinity, duration: 20, ease: "easeInOut" }}
        className="golden-glow absolute -top-20 -left-20 w-[400px] h-[400px] bg-[#E7D4A8] rounded-full blur-[80px] opacity-40 z-0"
      ></motion.div>
      <motion.div
        animate={{ x: [0, -30, 15, 0], y: [0, -40, 30, 0], scale: [1, 0.9, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 20, ease: "easeInOut", delay: -5 }}
        className="golden-glow absolute bottom-0 right-0 w-[300px] h-[300px] bg-primary-fixed rounded-full blur-[80px] opacity-40 z-0"
      ></motion.div>
      <motion.div
        animate={{ x: [0, 25, -15, 0], y: [0, 50, 80, 0], scale: [1, 1.1, 0.9, 1] }}
        transition={{ repeat: Infinity, duration: 20, ease: "easeInOut", delay: -12 }}
        className="golden-glow absolute top-1/2 left-1/3 w-[250px] h-[250px] bg-secondary-fixed rounded-full blur-[80px] opacity-40 z-0"
      ></motion.div>

      <main className="relative z-10 flex flex-col items-center text-center max-w-lg w-full">

        {/* Central Medallion */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="relative w-40 h-40 mb-12 flex items-center justify-center"
        >
          {/* Spinning Outer Ring with gold accent */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 12, ease: "linear" }}
            className="absolute inset-0 border border-[#E7D4A8]/40 rounded-full"
          >
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#E7D4A8] rounded-full shadow-sm"></div>
          </motion.div>

          {/* Ivory Medallion */}
          <div className="w-32 h-32 bg-surface-container-lowest rounded-full border border-hairline flex items-center justify-center shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-transform duration-700 hover:scale-105">
            <span className="material-symbols-outlined text-primary text-5xl opacity-80">yard</span>
          </div>
        </motion.div>

        {/* Typography Section */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="space-y-4 mb-section-margin"
        >
          <h1 className="font-display text-display text-tertiary tracking-tight">
            Coming Soon
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant px-4">
            A sacred digital space for your daily spiritual discipline is currently being prepared with love.
          </p>
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-4 w-full"
        >
          <button
            onClick={() => navigate(-1)}
            className="w-full sm:w-1/2 px-8 py-3 rounded-full border border-hairline text-tertiary font-label-md text-label-md bg-surface-container-lowest hover:bg-surface-container-low transition-all duration-300 shadow-sm active:scale-95"
          >
            Go Back
          </button>

          <button
            onClick={() => navigate('/')}
            className="w-full sm:w-1/2 px-8 py-3 rounded-full saffron-gradient text-white font-label-md text-label-md shadow-[0px_10px_30px_rgba(150,73,0,0.2)] hover:opacity-90 active:scale-95 transition-all duration-300"
          >
            Go Home
          </button>
        </motion.div>

        {/* Subtle Footer Text */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.4 }}
          transition={{ delay: 0.4 }}
          className="mt-section-margin"
        >
          <p className="font-label-sm text-label-sm text-on-surface uppercase tracking-[0.2em]">
            SadhanaGPT • Divine Accountability
          </p>
        </motion.div>

      </main>
    </div>
  );
};

export default UnderConstruction;
