import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

// DEV-ONLY login bypass. When running `npm run dev` and no real user is
// logged in, inject a mock user so protected routes are reachable without
// a backend login. Never active in production builds (import.meta.env.DEV).
const DEV_MOCK_USER = {
  user_id: 'dev-user-1',
  access_token: 'dev-access-token',
  user_type: 'student', // change to 'counsellor' to land on counsellor routes
  name: 'Dev User',
  email: 'dev@local.test',
  picture: '',
};

const AuthGuard = () => {
  const userDetailsStr = localStorage.getItem('user_details');
  let userDetails = userDetailsStr ? JSON.parse(userDetailsStr) : null;

  // Check if at least user_id and access_token exist as requested
  let isAuthenticated = userDetails && userDetails.user_id && userDetails.access_token;

  // Dev bypass: seed a mock user when unauthenticated during local development.
  if (!isAuthenticated && import.meta.env.DEV) {
    userDetails = DEV_MOCK_USER;
    isAuthenticated = true;
  }

  if (!isAuthenticated) {
    // Log out: Clear potential partial data
    // localStorage.removeItem('user_details');
    // Redirect to root /
    return <Navigate to="/" replace />;
  }

  // If authenticated, pass the securely parsed user details natively through all child routes
  return <Outlet context={{ userDetails }} />;
};

export default AuthGuard;
