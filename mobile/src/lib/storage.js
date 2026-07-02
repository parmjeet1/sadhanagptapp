import AsyncStorage from "@react-native-async-storage/async-storage";

const USER_KEY = "user_details";

export const getUserDetails = async () => {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const setUserDetails = async (obj) => {
  try {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(obj || {}));
  } catch {
    /* ignore */
  }
};

export const clearUserDetails = async () => {
  try {
    await AsyncStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
};

export const getItem = async (key) => {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
};

export const setItem = async (key, value) => {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

export const removeItem = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};
