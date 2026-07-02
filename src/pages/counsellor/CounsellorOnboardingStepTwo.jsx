import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { postRequest, getRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';
import { AnimatePresence, motion } from 'framer-motion';

const CounsellorOnboardingStepTwo = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobile: '',
    templeId: ''

  });

  const [temples, setTemples] = useState([]);
  const [isFetchingTemples, setIsFetchingTemples] = useState(true);

  const [userDetails, setUserDetails] = useState(JSON.parse(localStorage.getItem('user_details') || 'null'));
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  useEffect(() => {
    /*
    const params = new URLSearchParams(window.location.search);
    const userDataParam = params.get('user_data');
    const userParam = params.get('user');

    let initialDetails = userDetails;

    if (userDataParam || userParam) {
      try {
        const rawData = userDataParam || userParam;
        initialDetails = JSON.parse(decodeURIComponent(rawData));

        localStorage.setItem('user_details', JSON.stringify(initialDetails));
        setUserDetails(initialDetails);
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (err) {
        console.error("Failed to parse user data from URL", err);
      }
    }
    */

    let initialDetails = userDetails;

    if (initialDetails) {
      setFormData(prev => ({
        ...prev,
        name: initialDetails.name || prev.name,
        email: initialDetails.email || prev.email
      }));
    }

    // Fetch the list of dynamically available temples/centers
    getRequest('/temple-list', { page_no: 1 }, (response) => {
       console.log("Temple API response:", response);
       const res = response.data;
       let templeData = [];
       if (Array.isArray(res)) {
           templeData = res;
       } else if (res && res.data) {
           if (Array.isArray(res.data)) templeData = res.data;
           else if (Array.isArray(res.data.temple_list)) templeData = res.data.temple_list;
           else if (Array.isArray(res.data.temples)) templeData = res.data.temples;
           else if (Array.isArray(res.data.data)) templeData = res.data.data;
       } else if (res && Array.isArray(res.temple_list)) {
           templeData = res.temple_list;
       } else if (res && Array.isArray(res.temples)) {
           templeData = res.temples;
       }

       if (Array.isArray(templeData) && templeData.length > 0) {
           setTemples(templeData);
       } else {
           console.warn("Could not find a valid temple array in response:", response);
       }
       setIsFetchingTemples(false);
    });

  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleContinue = async () => {
    const userRole = userDetails?.userRole || 'counsellor';

    const finalData = {
      name: formData.name,
      email: formData.email,
      mobile: formData.mobile,
      temple_id: formData.templeId,
      birthday: formData.birthday || null,
      user_type: userRole,
      device_name: "Web Browser",
      added_from: "Web App",
      google_id: userDetails?.google_id || userDetails?.id,
      profile: userDetails?.picture || null

    };


    postRequest('/on-boarding', finalData, (response) => {
      const { message, type } = processResponse(response);
      const res = response.data;

      if (type === 'success') {
        if (res?.data) {
          const existingDetails = JSON.parse(localStorage.getItem('user_details') || '{}');
          const updatedDetails = {
            ...existingDetails,
            ...(res.data || res)
          };
          localStorage.setItem('user_details', JSON.stringify(updatedDetails));
          setUserDetails(res.data);
        }
       navigate('/counsellor/dashboard');
        // showToast(message || "Onboarding completed successfully!", "success");
        // setTimeout(() => navigate('/counsellor/dashboard'), 1500);
      } else {
        showToast(message || "Failed to complete onboarding", "error");
        console.error("Failed to complete onboarding:", message);
      }
    });
  };

  const isDisabled = !formData.name || !formData.email || !formData.mobile || !formData.templeId;

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md flex justify-center selection:bg-primary-fixed">
      <div className="w-full max-w-md bg-background flex flex-col relative min-h-screen">

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md px-6 py-4 border-b border-hairline">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 flex items-center justify-start text-on-surface-variant hover:opacity-80 transition-opacity"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            {/* Progress dots — final counsellor step: 2 dots, 2nd active */}
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-surface-container-high" />
              <div className="w-8 h-2.5 rounded-full bg-primary-container" />
            </div>
            <div className="w-10" />
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-6 pt-8 pb-32 hide-scrollbar">
          {/* Hero Section */}
          <section className="mb-10">
            <h1 className="font-display text-headline-lg-mobile text-tertiary mb-2">Almost there</h1>
            <p className="font-body-md text-body-md text-outline">Complete your Counsellor profile</p>
          </section>

          {/* Form Section */}
          <div className="space-y-6">
            <div className="space-y-1.5">
              <label className="block font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">Full Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Arjuna Pandava"
                className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">Email Address</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="devotee@sadhana.com"
                className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">Mobile</label>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="+91 00000 00000"
                  className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">Date of Birth</label>
                <input
                  type="date"
                  name="birthday"
                  value={formData.birthday}
                  onChange={handleChange}
                  className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 px-1 opacity-70">
              <span className="material-symbols-outlined text-[16px] text-outline">lock</span>
              <span className="font-label-sm text-label-sm text-outline">Your data is kept sacred and never shared.</span>
            </div>

            {/* Divider */}
            <div className="py-4">
              <hr className="border-hairline" />
            </div>

            {/* Temple / Centre Section */}
            <div className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="font-headline-md text-headline-md text-tertiary font-display">Find your centre</label>
                <p className="font-label-sm text-label-sm text-outline">Select the temple or centre you serve</p>
              </div>
              <div className="relative group">
                <select
                  name="templeId"
                  value={formData.templeId}
                  onChange={handleChange}
                  disabled={isFetchingTemples || temples.length === 0}
                  className="w-full appearance-none bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 pr-12 text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/40 transition-all disabled:opacity-60"
                >
                  <option value="" disabled>
                    {isFetchingTemples ? "Fetching temples..." : "Select your base temple..."}
                  </option>
                  {temples.map(temple => {
                    const id = temple.temple_id || temple.id;
                    const name = temple.temple_name || temple.name;
                    return <option key={id} value={id}>{name}</option>;
                  })}
                </select>
                <span className="material-symbols-outlined pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-outline">expand_more</span>
              </div>
            </div>
          </div>
        </main>

        {/* Sticky Bottom Navigation */}
        <footer className="fixed sm:absolute bottom-0 left-0 right-0 p-4 bg-surface/90 backdrop-blur-md border-t border-hairline z-40">
          <button
            onClick={handleContinue}
            disabled={isDisabled}
            className={`w-full font-label-md text-label-md py-4 rounded-full transition-transform active:scale-95 ${
              isDisabled
                ? 'bg-surface-variant text-outline cursor-not-allowed'
                : 'saffron-gradient text-white shadow-[0px_10px_30px_rgba(42,30,22,0.15)]'
            }`}
          >
            Continue
          </button>
          <div className="h-safe" />
        </footer>

        <AnimatePresence>
          {toast.show && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className={`fixed bottom-28 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border w-max max-w-[90%] ${
                toast.type === 'error' ? 'bg-error-container border-error-container text-on-error-container' : 'bg-secondary-container border-secondary-container text-on-secondary-container'
              }`}
            >
              <div className="font-bold text-[14px]">{toast.message}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default CounsellorOnboardingStepTwo;
