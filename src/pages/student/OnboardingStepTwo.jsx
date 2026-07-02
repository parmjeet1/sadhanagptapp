import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRequest, postRequest } from '../../services/api';
import { processResponse } from '../../utils/apiUtils';
import { motion, AnimatePresence } from 'framer-motion';

const OnboardingStepTwo = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobile: '',
    dob: '',
    counselorEmail: ''
  });

  const [counselors, setCounselors] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCounselor, setSelectedCounselor] = useState(null);
  const [userDetails, setUserDetails] = useState(JSON.parse(localStorage.getItem('user_details') || 'null'));
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [counselorEmailError, setCounselorEmailError] = useState('');

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message: message, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };


  useEffect(() => {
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

    if (initialDetails) {
      setFormData(prev => ({
        ...prev,
        name: initialDetails.name || prev.name,
        email: initialDetails.email || prev.email
      }));
    }
  }, []);

  // Fetch counselor list based on search text
  const fetchCounselors = async (searchText) => {
    if (!searchText || searchText.length < 2) {
      setCounselors([]);
      return;
    }

    setIsSearching(true);
    getRequest(`/counsellor-list`, { search_text: searchText }, (response) => {
      const res = response.data;

      // Handle the specific format: { data: [...], message: [...] }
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

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    if (name === 'counselorEmail') {
      // Always clear error while user is actively typing/searching
      setCounselorEmailError('');
      fetchCounselors(value);
      // Reset selected counselor if user is typing a new search
      if (selectedCounselor) setSelectedCounselor(null);
    }
  };

  const handleSelectCounselor = (counselor) => {
    setSelectedCounselor(counselor);
    setCounselorEmailError(''); // Clear any error when a counsellor is picked from search
    setFormData({ ...formData, counselorEmail: counselor.email || counselor.name });
    setCounselors([]);
  };
 const referred_counsellor_id=localStorage.getItem('referred_counsellor_id');

  const handleContinue = async () => {
    // Validate counsellor field before submitting
    const counselorVal = formData.counselorEmail.trim();
    if (!referred_counsellor_id && counselorVal && !selectedCounselor && !isValidEmail(counselorVal)) {
      setCounselorEmailError('Please enter a valid email address or select a counsellor from the search results.');
      showToast('Invalid counsellor input. Please enter an email or pick from search.', 'error');
      return;
    }
    const userRole = userDetails?.user_type || 'student';

    // Construct the payload — if no counsellor selected, send the raw email for backend to auto-create

    const finalData = {
     counsellor_id: referred_counsellor_id ? referred_counsellor_id
     : (selectedCounselor ? selectedCounselor.user_id : null),
      new_counsellor_email: !selectedCounselor && formData.counselorEmail ? formData.counselorEmail.trim() : null,
      name: formData.name,
      email: formData.email,
      mobile: formData.mobile,
      birthday: formData.birthday,
      user_type: userRole,
      device_name: "Web Browser",
      added_from: "Web App",
      google_id: userDetails?.google_id,
      profile: userDetails?.picture || null // profile refers to picture URL
    };

    console.log("Final Onboarding Data Payload:", finalData);

    postRequest('/on-boarding', finalData, (response) => {
      const { message, type } = processResponse(response.data);
      const res = response.data;
      const resData = res.data || res;

      if (type === 'success') {
        // Update localStorage with the latest tokens and user info from server
        if (resData) {
          const existingDetails = JSON.parse(localStorage.getItem('user_details') || '{}');
          const updatedDetails = {
            ...existingDetails,
            ...resData
          };
          localStorage.setItem('user_details', JSON.stringify(updatedDetails));
          setUserDetails(resData);
        }

        showToast(message, "success");
        navigate('/student/dashboard');
        // setTimeout(() => navigate('/student/dashboard'), 1500);
      } else {
        showToast(message, type);
        console.error("Failed to complete onboarding:", message);
      }
    });
  };

  // Build initials for counsellor avatar circle
  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  };

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md flex justify-center selection:bg-primary-fixed">
      <div className="w-full max-w-md flex flex-col relative">

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md px-container-padding py-4 border-b border-hairline w-full">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 flex items-center justify-start text-on-surface-variant hover:opacity-80 transition-opacity"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <span className="font-label-md text-label-md text-outline uppercase tracking-widest">
              Step 2 of 3
            </span>
            <div className="w-10"></div>
          </div>

          {/* Progress Bar */}
          <div className="flex gap-2 h-1 px-1">
            <div className="flex-1 saffron-gradient rounded-full"></div>
            <div className="flex-1 saffron-gradient rounded-full"></div>
            <div className="flex-1 bg-surface-variant rounded-full"></div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-container-padding pt-8 pb-32">

          {/* Hero Section */}
          <section className="mb-10">
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-primary mb-2">
              Tell us a bit more
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              This personalises your spiritual journey and helps us connect you with the right community.
            </p>
          </section>

          {/* Form Section */}
          <div className="space-y-6">

            {/* Name Input */}
            <div className="space-y-1.5">
              <label className="font-label-sm text-label-sm text-outline ml-1 block">Full Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Arjuna Pandava"
                className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-secondary-fixed transition-all"
              />
            </div>

            {/* Email Input */}
            <div className="space-y-1.5">
              <label className="font-label-sm text-label-sm text-outline ml-1 block">Email Address</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="devotee@sadhana.com"
                className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-secondary-fixed transition-all"
              />
            </div>

            {/* Mobile + Date of Birth */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-label-sm text-label-sm text-outline ml-1 block">Mobile</label>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="+91 00000 00000"
                  className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-secondary-fixed transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-label-sm text-label-sm text-outline ml-1 block">Date of Birth</label>
                <input
                  type="date"
                  name="birthday"
                  value={formData.birthday}
                  onChange={handleChange}
                  className="w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 text-on-surface placeholder:text-outline-variant outline-none focus:border-primary-container focus:ring-2 focus:ring-secondary-fixed transition-all"
                />
              </div>
            </div>

            {/* Lock Info Text */}
            <div className="flex items-center gap-2 px-1 opacity-70">
              <span className="material-symbols-outlined text-[16px] text-outline">lock</span>
              <span className="font-label-sm text-label-sm text-outline">Your data is kept sacred and never shared.</span>
            </div>

            {/* Divider */}
            <div className="py-4">
              <hr className="border-hairline" />
            </div>

            {/* Counsellor Search Section */}
            {!referred_counsellor_id && (
              <div className="space-y-4 relative">
                <div className="flex flex-col gap-1">
                  <label className="font-headline-md text-headline-md text-primary">Find your counsellor</label>
                  <p className="font-label-sm text-label-sm text-on-surface-variant">Search by name, temple, or city</p>
                </div>

                <div className="relative group">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    name="counselorEmail"
                    value={formData.counselorEmail}
                    onChange={handleChange}
                    placeholder="Search for a guide..."
                    className={`w-full bg-surface-container-low border rounded-xl pl-12 pr-12 py-3.5 text-on-surface placeholder:text-outline-variant outline-none transition-all ${
                      counselorEmailError
                        ? 'border-error focus:border-error focus:ring-2 focus:ring-error-container'
                        : 'border-hairline focus:border-primary-container focus:ring-2 focus:ring-secondary-fixed'
                    }`}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-outline">
                    {isSearching && (
                      <div className="w-5 h-5 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
                    )}
                  </div>

                  {/* Search Results Dropdown */}
                  {counselors.length > 0 && !selectedCounselor && (
                    <div className="absolute top-full left-0 w-full mt-2 bg-surface-container-low border border-hairline rounded-2xl shadow-xl z-30 overflow-hidden">
                      <div className="p-2 space-y-1 max-h-60 overflow-y-auto hide-scrollbar">
                        {counselors.map((counselor) => (
                          <div
                            key={counselor.user_id}
                            onClick={() => handleSelectCounselor(counselor)}
                            className="flex items-center justify-between p-3 rounded-xl cursor-pointer hover:bg-surface-container transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center font-bold text-on-primary-fixed shrink-0">
                                {getInitials(counselor.name)}
                              </div>
                              <div>
                                <p className="font-label-md text-label-md text-on-surface">{counselor.name}</p>
                                <p className="text-[11px] text-outline">{counselor.email}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Inline Error Message */}
                {counselorEmailError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm border bg-error-container/30 text-tertiary border-error-container animate-in fade-in slide-in-from-top-1">
                    <span className="material-symbols-outlined text-[18px] shrink-0">info</span>
                    <span className="font-label-sm text-label-sm">{counselorEmailError}</span>
                  </div>
                )}

                {/* Selected / Invited Indicator */}
                {!counselorEmailError && (selectedCounselor || (!selectedCounselor && isValidEmail(formData.counselorEmail))) && (
                  <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm border animate-in fade-in slide-in-from-top-1 ${
                    selectedCounselor
                      ? 'bg-secondary-fixed text-on-secondary-fixed border-secondary-fixed-dim'
                      : 'bg-surface-container text-on-surface-variant border-hairline'
                  }`}>
                    <span className="material-symbols-outlined text-[18px] fill text-secondary">check_circle</span>
                    <span className="font-label-md text-label-md">
                      {selectedCounselor ? 'Counsellor selected' : 'New counsellor will be invited'}
                    </span>
                    <button
                      onClick={() => {
                        setSelectedCounselor(null);
                        setCounselorEmailError('');
                        setFormData({ ...formData, counselorEmail: '' });
                      }}
                      className="ml-auto text-outline hover:text-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </main>

        {/* Sticky Bottom Navigation */}
        <footer className="fixed bottom-0 w-full max-w-md p-gutter bg-surface/90 backdrop-blur-md border-t border-hairline z-50">
          <button
            onClick={handleContinue}
            className="w-full saffron-gradient text-white font-label-md text-label-md py-4 rounded-full shadow-[0px_10px_30px_rgba(42,30,22,0.15)] active:scale-95 transition-transform outline-none"
          >
            Continue
          </button>
          <div className="h-safe"></div>
        </footer>

      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border ${toast.type === 'error'
                ? 'bg-error-container/30 border-error-container text-tertiary'
                : 'bg-secondary-fixed border-secondary-fixed-dim text-on-secondary-fixed'
              }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {toast.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <span className="font-label-md text-label-md">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default OnboardingStepTwo;
