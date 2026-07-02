import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const GoogleCallback = () => {
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const dataParam = params.get('data');
        const userParam = params.get('user');

        const rawData = dataParam || userParam;

        if (rawData) {
            try {
                const decodedData = JSON.parse(decodeURIComponent(rawData));
                const user = decodedData.user || decodedData;

                // Store all profile and auth data in localStorage
                localStorage.setItem('user_details', JSON.stringify({
                    ...user, // Merge all fields from backend (user_id, access_token, user_type, etc.)
                    google_id: user.google_id || user.id || user.sub,
                    name: user.name || user.displayName,
                    email: user.email,
                    picture: user.picture || user.avatar_url
                }));

                // Navigate based on user status/registration
                if (user.status === 'existing_user' && user.user_type) {
                    navigate(`/${user.user_type}/dashboard`);
                } else if (user.user_type === 'student' || user.user_type === 'counsellor') {
                    // If we already know the type but they aren't marked as "existing", maybe continue onboarding
                    navigate("/onboarding");
                } else {
                    // Default fallback
                    navigate("/onboarding");
                }
            } catch (error) {
                console.error("Failed to parse user data from URL:", error);
                navigate("/");
            }
        } else {
            // Check if there's an error param
            const error = params.get('error');
            if (error) {
                console.error("Auth error:", error);
            }
            navigate("/");
        }
    }, [location, navigate]);

    return (
        <main className="relative min-h-screen flex flex-col items-center justify-center px-container-padding py-section-margin overflow-hidden bg-background font-body-md text-on-background">
            {/* Background Elements */}
            <div className="absolute inset-0 golden-glow pointer-events-none"></div>

            {/* Content Container */}
            <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center">
                {/* Saffron Spinner */}
                <div className="w-14 h-14 border-4 border-primary-container border-t-transparent rounded-full animate-spin"></div>

                {/* Message */}
                <h1 className="mt-8 font-headline-md text-headline-md text-tertiary">Finishing login…</h1>
                <p className="mt-2 font-body-md text-body-md text-outline flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                    Preparing your sanctuary
                </p>
            </div>
        </main>
    );
};

export default GoogleCallback;
