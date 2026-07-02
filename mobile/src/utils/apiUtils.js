export const processResponse = (response) => {
  if (!response) {
    return { message: "Network error", type: "error" };
  }

  const data = response;

  let rawMessage = data.message;
  if (Array.isArray(rawMessage)) {
    rawMessage = rawMessage[0];
  }

  let type = "success";
  if (data.code === 400) {
    type = "error";
  } else if (data.code === 422) {
    type = "warning";
  }

  return {
    message: rawMessage || (type === "success" ? "Success" : "Error"),
    type,
  };
};

export const flattenMessage = (message) => {
  if (!message) return "";
  if (Array.isArray(message)) return message[0];
  return String(message);
};
