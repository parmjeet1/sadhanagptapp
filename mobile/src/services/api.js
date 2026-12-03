import axios from "axios";
import { API_BASE_URL, AUTHORIZATION_KEY } from "../config";
import { getUserDetails } from "../lib/storage";

axios.defaults.baseURL = API_BASE_URL;

const buildHeaders = async (extra = {}) => {
  const userDetails = await getUserDetails();
  const headers = {
    Authorization: AUTHORIZATION_KEY,
    ...extra,
  };
  const token = userDetails?.access_token || userDetails?.accesstoken;
  if (token) headers.accesstoken = token;
  return headers;
};

// 1. Multipart form-data POST (file uploads)
export const postRequestWithFile = async (URL, requestData, callback) => {
  try {
    const headers = await buildHeaders();
    const response = await axios({ method: "POST", url: URL, data: requestData, headers });
    if (callback) return callback(response);
    return response;
  } catch (err) {
    if (callback) return callback(err.response || err);
    throw err;
  }
};

// 2. JSON POST
export const postRequest = async (URL, requestData, callback) => {
  try {
    const headers = await buildHeaders({ "Content-Type": "application/json" });
    const response = await axios({ method: "POST", url: URL, data: requestData, headers });
    if (callback) return callback(response);
    return response;
  } catch (err) {
    if (callback) return callback(err.response || err);
    throw err;
  }
};

// 3. GET
export const getRequest = async (URL, requestData, callback) => {
  try {
    const headers = await buildHeaders({ "Content-Type": "application/json" });
    const response = await axios({ method: "GET", url: URL, params: requestData, headers });
    if (callback) return callback(response);
    return response;
  } catch (err) {
    console.log("API GET request error:", err?.message);
    if (callback) return callback(err.response || err);
    throw err;
  }
};

// 4. DELETE
export const deleteRequest = async (URL, requestData, callback) => {
  try {
    const headers = await buildHeaders({ "Content-Type": "application/json" });
    const response = await axios({ method: "DELETE", url: URL, data: requestData, headers });
    if (callback) return callback(response);
    return response;
  } catch (err) {
    console.log("API DELETE request error:", err?.message);
    if (callback) return callback(err.response || err);
    throw err;
  }
};
