import { useState, useEffect, useCallback } from "react";
import { getUserDetails, setUserDetails, clearUserDetails } from "../lib/storage";
import { DEV_LOGIN_BYPASS } from "../config";

// DEV-only mock so protected screens are reachable in Expo preview without a backend login.
export const DEV_USER = {
  user_id: "dev-user-1",
  access_token: "dev-access-token",
  user_type: "student",
  name: "Arjuna",
  email: "dev@local.test",
  picture: "",
};

export function useUser() {
  const [userDetails, setState] = useState(null);

  const load = useCallback(async () => {
    let u = await getUserDetails();
    if ((!u || !u.user_id || !u.access_token) && DEV_LOGIN_BYPASS) {
      u = DEV_USER;
    }
    setState(u || {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = useCallback(async (patch) => {
    const current = await getUserDetails();
    const next = { ...current, ...patch };
    await setUserDetails(next);
    setState(next);
    return next;
  }, []);

  const logout = useCallback(async () => {
    await clearUserDetails();
    setState({});
  }, []);

  return { userDetails: userDetails || {}, isReady: userDetails !== null, reload: load, update, logout };
}
