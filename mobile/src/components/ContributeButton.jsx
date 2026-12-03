import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { WebView } from "react-native-webview";
import Icon from "./Icon";
import { postRequest } from "../services/api";
import { getUserDetails } from "../lib/storage";

/**
 * Mobile port of web components/shared/ContributeButton.jsx (ContributeButton + ContributeModal).
 * Same endpoints: /create-razorpay-order + /verify-razorpay-payment. Razorpay Checkout (web SDK) runs inside a
 * WebView, so no native Razorpay dependency is required.
 */

const razorpayHtml = (options) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;background:#fff7ed;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#9a3412}</style></head>
<body><div>Opening secure payment...</div>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function post(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var opts = ${JSON.stringify(options)};
  opts.handler = function(r){ post({type:'success', payload:r}); };
  opts.modal = { ondismiss: function(){ post({type:'dismiss'}); } };
  window.onload = function(){
    try {
      var rzp = new Razorpay(opts);
      rzp.on('payment.failed', function(resp){ post({type:'failed', message:(resp.error&&resp.error.description)||'Transaction cancelled'}); });
      rzp.open();
    } catch(e){ post({type:'error', message:String(e)}); }
  };
</script></body></html>`;

export function ContributeModal({ isOpen, onClose, initialAmount = 100, razorpayKeyId = "", onSuccess }) {
  const [customAmount, setCustomAmount] = useState(initialAmount || 100);
  const [customMessage, setCustomMessage] = useState("");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [checkoutHtml, setCheckoutHtml] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);
  const [user, setUser] = useState({});

  useEffect(() => {
    if (isOpen) {
      setCustomAmount(initialAmount || 100);
      getUserDetails().then((u) => setUser(u || {})).catch(() => {});
    }
  }, [isOpen, initialAmount]);

  // The button is rendered inside arbitrary screens/scroll views, so use a native alert instead of an overlay toast.
  const showToast = (message, type = "success") => {
    setTimeout(() => Alert.alert(type === "error" ? "Payment" : "Thank you", message), 300);
  };

  const userName = user?.name || user?.username || "Supporter";
  const userEmail = user?.email || "";
  const userPhone = user?.mobile || user?.phone || "";
  const userId = user?.user_id || user?.id || null;

  const handleBuyBook = () => {
    setIsProcessingPayment(true);
    const paymentAmount = customAmount && customAmount > 0 ? customAmount : initialAmount || 100;

    postRequest(
      "/create-razorpay-order",
      { amount: paymentAmount },
      (res) => {
        const resData = res?.data;
        if (!resData || resData.status === 0 || !resData.data?.order_id) {
          setIsProcessingPayment(false);
          showToast(resData?.message?.[0] || "Failed to create payment order.", "error");
          return;
        }
        const { order_id, amount: orderAmount, currency, key_id } = resData.data;
        const razorpayKey = key_id || razorpayKeyId;
        if (!razorpayKey) {
          setIsProcessingPayment(false);
          showToast("Razorpay Key ID is not configured.", "error");
          return;
        }
        const options = {
          key: razorpayKey,
          amount: orderAmount,
          currency: currency || "INR",
          order_id,
          name: "SadhanaGpt",
          description: "Offer Your Love - Support SadhanaGpt",
          prefill: { name: userName, email: userEmail, contact: userPhone },
          notes: { user_message: customMessage || "No message provided" },
          theme: { color: "#ea580c" },
        };
        setPendingPayment({ amount: paymentAmount });
        setCheckoutHtml(razorpayHtml(options));
      },
      () => {
        setIsProcessingPayment(false);
        showToast("Could not create payment order.", "error");
      }
    );
  };

  const closeCheckout = () => {
    setCheckoutHtml(null);
    setPendingPayment(null);
    setIsProcessingPayment(false);
  };

  const onCheckoutMessage = (event) => {
    let msg;
    try {
      msg = JSON.parse(event.nativeEvent.data);
    } catch (e) {
      return;
    }
    if (msg.type === "dismiss") return closeCheckout();
    if (msg.type === "failed" || msg.type === "error") {
      closeCheckout();
      showToast(`Payment failed: ${msg.message || "Transaction cancelled"}`, "error");
      return;
    }
    if (msg.type === "success") {
      const r = msg.payload || {};
      const amount = pendingPayment?.amount;
      setCheckoutHtml(null);
      postRequest(
        "/verify-razorpay-payment",
        {
          razorpay_order_id: r.razorpay_order_id,
          razorpay_payment_id: r.razorpay_payment_id,
          razorpay_signature: r.razorpay_signature,
          amount,
          userName,
          userEmail,
          user_id: userId,
          message: customMessage,
        },
        (verifyRes) => {
          setIsProcessingPayment(false);
          setPendingPayment(null);
          onClose?.();
          const vData = verifyRes?.data || verifyRes;
          if (vData?.status === 1) {
            showToast("Thank you so much for your support!", "success");
            setCustomMessage("");
            if (onSuccess) onSuccess(vData);
          } else {
            showToast(vData?.message?.[0] || "Payment verification failed.", "error");
          }
        },
        () => {
          setIsProcessingPayment(false);
          showToast("Error verifying payment on server.", "error");
        }
      );
    }
  };

  return (
    <>
      <Modal
        visible={!!isOpen && !checkoutHtml}
        transparent
        animationType="fade"
        onRequestClose={() => !isProcessingPayment && onClose?.()}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 16 }}
        >
          <LinearGradient
            colors={["#ea580c", "#f97316", "#f59e0b"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 24, padding: 24, gap: 16 }}
          >
            <Pressable
              onPress={onClose}
              className="absolute rounded-full p-2"
              style={{ top: 12, right: 12, backgroundColor: "rgba(255,255,255,0.1)", zIndex: 5 }}
            >
              <Icon name="close" size={18} color="#fff" />
            </Pressable>
            <View className="flex-row items-center" style={{ gap: 12, paddingRight: 28 }}>
              <View className="rounded-2xl p-3" style={{ backgroundColor: "rgba(255,255,255,0.2)" }}>
                <Icon name="menu_book" size={24} color="#fff" />
              </View>
              <View>
                <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>Offer Your Love</Text>
                <Text style={{ fontSize: 12, color: "#fef3c7" }}>Choose support amount & personal note</Text>
              </View>
            </View>

            <View style={{ backgroundColor: "rgba(0,0,0,0.1)", borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#fef3c7", textTransform: "uppercase", letterSpacing: 1 }}>
                Select Support Amount (INR)
              </Text>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {[100, 250, 500, 1000].map((amt) => (
                  <Pressable
                    key={amt}
                    onPress={() => setCustomAmount(amt)}
                    className="rounded-xl px-4 py-2 active:opacity-90"
                    style={{ backgroundColor: customAmount === amt ? "#fff" : "rgba(255,255,255,0.2)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "800", color: customAmount === amt ? "#ea580c" : "#fff" }}>
                      {"₹"}
                      {amt}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ fontSize: 11, fontWeight: "600", color: "rgba(254,243,199,0.9)" }}>Or enter custom amount:</Text>
              <View className="flex-row items-center rounded-xl bg-white" style={{ paddingHorizontal: 14 }}>
                <Text style={{ fontWeight: "800", color: "#ea580c", fontSize: 14 }}>{"₹"}</Text>
                <TextInput
                  value={customAmount ? String(customAmount) : ""}
                  onChangeText={(t) => setCustomAmount(t === "" ? "" : Number(t.replace(/[^0-9]/g, "")) || "")}
                  keyboardType="number-pad"
                  placeholder="Enter amount in INR"
                  placeholderTextColor="#9ca3af"
                  style={{ flex: 1, paddingVertical: 12, paddingLeft: 8, fontWeight: "800", fontSize: 14, color: "#1f2937" }}
                />
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#fef3c7", textTransform: "uppercase", letterSpacing: 1 }}>
                Personal Note (Optional)
              </Text>
              <TextInput
                value={customMessage}
                onChangeText={setCustomMessage}
                placeholder="Leave an encouraging message for the team..."
                placeholderTextColor="#9ca3af"
                multiline
                textAlignVertical="top"
                style={{ backgroundColor: "#fff", borderRadius: 12, padding: 12, fontSize: 12, color: "#1f2937", height: 76 }}
              />
            </View>

            <Pressable
              onPress={handleBuyBook}
              disabled={isProcessingPayment}
              className="flex-row items-center justify-center rounded-2xl bg-white py-3.5 active:opacity-90"
              style={{ gap: 8, opacity: isProcessingPayment ? 0.75 : 1 }}
            >
              {isProcessingPayment ? <ActivityIndicator size="small" color="#ea580c" /> : <Icon name="favorite" size={16} color="#ea580c" />}
              <Text style={{ color: "#ea580c", fontWeight: "800", fontSize: 14 }}>
                {isProcessingPayment ? "Processing Payment..." : `Gift with Love & Support (₹${customAmount || 100})`}
              </Text>
            </Pressable>
          </LinearGradient>
        </KeyboardAvoidingView>
      </Modal>

      {/* Razorpay Checkout (web SDK inside a WebView) */}
      <Modal visible={!!checkoutHtml} animationType="slide" onRequestClose={closeCheckout}>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: "#fff" }}>
          <View className="flex-row items-center justify-between px-4 py-3" style={{ borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}>
            <Text style={{ fontWeight: "700", fontSize: 15, color: "#0f172a" }}>Secure Payment</Text>
            <Pressable onPress={closeCheckout} hitSlop={10}>
              <Icon name="close" size={22} color="#0f172a" />
            </Pressable>
          </View>
          {checkoutHtml ? (
            <WebView
              originWhitelist={["*"]}
              source={{ html: checkoutHtml, baseUrl: "https://checkout.razorpay.com" }}
              onMessage={onCheckoutMessage}
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
              style={{ flex: 1 }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>

    </>
  );
}

const ContributeButton = ({
  buttonText = "Contribute",
  variant = "gradient",
  showIcon = true,
  initialAmount = 100,
  razorpayKeyId = "",
  onClick,
  style,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handlePress = () => {
    if (onClick) onClick();
    setIsOpen(true);
  };

  const labelSize = variant === "full" ? 14 : variant === "outline" ? 14 : 12;
  const isGradient = variant === "gradient" || variant === "small" || variant === "full";

  const content = children || (
    <>
      {showIcon ? <Icon name="favorite" size={variant === "full" ? 18 : 14} color={variant === "light" ? "#ea580c" : "#fff"} /> : null}
      <Text style={{ color: variant === "light" ? "#ea580c" : "#fff", fontSize: labelSize, fontWeight: variant === "full" ? "900" : "800" }}>
        {buttonText}
      </Text>
    </>
  );

  let body;
  if (isGradient) {
    const pad =
      variant === "full"
        ? { paddingVertical: 16, borderRadius: 999, alignSelf: "stretch" }
        : variant === "small"
        ? { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 }
        : { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 };
    body = (
      <LinearGradient
        colors={["#f59e0b", "#ea580c"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, pad]}
      >
        {content}
      </LinearGradient>
    );
  } else if (variant === "outline") {
    body = (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" }}>
        {content}
      </View>
    );
  } else {
    body = (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: "#ffedd5", borderWidth: 1, borderColor: "#fed7aa" }}>
        {content}
      </View>
    );
  }

  return (
    <>
      <Pressable
        onPress={handlePress}
        className="active:opacity-90"
        style={[variant === "full" ? { alignSelf: "stretch" } : null, style]}
      >
        {body}
      </Pressable>
      <ContributeModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        initialAmount={initialAmount}
        razorpayKeyId={razorpayKeyId}
      />
    </>
  );
};

export default ContributeButton;
