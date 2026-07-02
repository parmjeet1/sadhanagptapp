import React from 'react';
import { useNavigate } from 'react-router-dom';

const RoleSelection = () => {
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {


    // Maintain user as json.{} for role and other details
    // const userDetailsStr = sessionStorage.getItem('user_details');
    // const userDetails = userDetailsStr ? JSON.parse(userDetailsStr) : {};
    // userDetails.role = role;
    // sessionStorage.setItem('user_details', JSON.stringify(userDetails));
    const existingUser = JSON.parse(localStorage.getItem("user_details")) || {};
    const updatedUser = {
    ...existingUser,
    user_type: role
};

localStorage.setItem("user_details", JSON.stringify(updatedUser));

    if (role === 'student') {
      navigate('/student/onboarding-step-2');
    } else if(role === 'counsellor') {
      navigate('/counsellor/onboarding-step-2');
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-on-surface mandala-fade overflow-x-hidden">
      {/* Soft golden hour glow */}
      <div className="fixed inset-0 z-0 pointer-events-none golden-glow"></div>

      {/* Header */}
      <header className="sticky top-0 w-full z-50 flex justify-between items-center px-4 py-2 bg-background/80 backdrop-blur-md border-b border-hairline">
        <button className="text-primary hover:opacity-80 transition-all active:scale-[0.98]">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <span className="font-headline-md text-headline-md text-tertiary">SadhanaGPT</span>
        <button className="text-primary hover:opacity-80 transition-all active:scale-[0.98]">
          <span className="material-symbols-outlined">notifications</span>
        </button>
      </header>

      {/* Main */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-64px)] px-6 py-10">
        {/* Hero */}
        <div className="text-center mb-10">
          <h1 className="font-display text-headline-lg-mobile text-tertiary mb-2">Tell us your path</h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-[280px] mx-auto opacity-80">
            Choose how you wish to engage with your spiritual discipline today.
          </p>
        </div>

        {/* Role Cards */}
        <div className="w-full max-w-sm flex flex-col gap-6">
          {/* Student Card */}
          <button
            onClick={() => handleRoleSelect('student')}
            className="group relative w-full overflow-hidden rounded-2xl p-8 flex flex-col items-center text-center bg-surface-container-lowest border border-hairline shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-all duration-300 active:scale-[0.98]"
          >
            <div className="mb-6 p-4 rounded-full bg-surface-container-low transition-all duration-500 group-active:scale-110">
              <span
                className="material-symbols-outlined text-[48px] text-primary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                potted_plant
              </span>
            </div>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-2">I am a Student</h2>
            <p className="font-label-md text-label-md text-outline">Track my daily sadhana</p>
          </button>

          {/* Counsellor Card */}
          <button
            onClick={() => handleRoleSelect('counsellor')}
            className="group relative w-full overflow-hidden rounded-2xl p-8 flex flex-col items-center text-center bg-surface-container-lowest border border-hairline shadow-[0px_10px_30px_rgba(42,30,22,0.05)] transition-all duration-300 active:scale-[0.98]"
          >
            <div className="mb-6 p-4 rounded-full bg-surface-container-low transition-all duration-500 group-active:scale-110">
              <span
                className="material-symbols-outlined text-[48px] text-primary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                temple_hindu
              </span>
            </div>
            <h2 className="font-headline-md text-headline-md text-on-surface mb-2">I am a Counsellor</h2>
            <p className="font-label-md text-label-md text-outline">Mentor and guide devotees</p>
          </button>
        </div>

        {/* Footer caption */}
        <div className="mt-12">
          <p className="font-label-md text-label-md text-outline uppercase tracking-widest opacity-60">
            Deepen your devotion
          </p>
        </div>
      </main>
    </div>
  );
};

export default RoleSelection;
