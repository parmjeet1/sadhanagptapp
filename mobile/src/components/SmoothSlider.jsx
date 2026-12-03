import React, { useEffect, useMemo, useRef, useCallback } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from "react-native-reanimated";

const THUMB = 28;

/**
 * UI-thread drag slider. Progress (0..1) lives in a shared value; the JS thread is
 * only notified when the snapped value changes (onChange) and once on release (onCommit).
 *
 * Props: value, max, step (default 1; use 5 for TIME), color, trackColor,
 *        onChange(v), onCommit(v), onDragChange(bool)
 */
export default function SmoothSlider({
  value,
  max,
  step = 1,
  color = "#1a73e8",
  trackColor = "#f1f5f9",
  onChange,
  onCommit,
  onDragChange,
}) {
  const safeMax = max > 0 ? max : 1;

  const progress = useSharedValue(Math.max(0, Math.min(1, value / safeMax)));
  const trackW = useSharedValue(0);
  const dragging = useSharedValue(false);
  const scale = useSharedValue(1);
  const lastVal = useSharedValue(value);

  // Keep latest callbacks without rebuilding gestures.
  const cbs = useRef({ onChange, onCommit, onDragChange });
  cbs.current = { onChange, onCommit, onDragChange };
  const jsChange = useCallback((v) => cbs.current.onChange && cbs.current.onChange(v), []);
  const jsCommit = useCallback((v) => cbs.current.onCommit && cbs.current.onCommit(v), []);
  const jsDrag = useCallback((d) => cbs.current.onDragChange && cbs.current.onDragChange(d), []);

  // External value changes: animate, but never fight an active drag.
  useEffect(() => {
    lastVal.value = value;
    if (dragging.value) return;
    progress.value = withTiming(Math.max(0, Math.min(1, value / safeMax)), { duration: 180 });
  }, [value, safeMax]);

  const gesture = useMemo(() => {
    const applyX = (x) => {
      "worklet";
      const w = trackW.value;
      if (w <= 0) return -1;
      const p = Math.max(0, Math.min(1, x / w));
      let v = Math.round((p * safeMax) / step) * step;
      if (v > safeMax) v = safeMax;
      if (v < 0) v = 0;
      progress.value = v / safeMax;
      if (v !== lastVal.value) {
        lastVal.value = v;
        runOnJS(jsChange)(v);
      }
      return v;
    };

    const pan = Gesture.Pan()
      .activeOffsetX([-8, 8])
      .failOffsetY([-14, 14])
      .onStart((e) => {
        dragging.value = true;
        scale.value = withTiming(1.15, { duration: 120 });
        runOnJS(jsDrag)(true);
        applyX(e.x);
      })
      .onUpdate((e) => {
        applyX(e.x);
      })
      .onEnd((e) => {
        runOnJS(jsCommit)(lastVal.value);
      })
      .onFinalize(() => {
        if (dragging.value) {
          dragging.value = false;
          scale.value = withTiming(1, { duration: 120 });
          runOnJS(jsDrag)(false);
        }
      });

    const tap = Gesture.Tap()
      .maxDistance(10)
      .onEnd((e, success) => {
        if (!success) return;
        const v = applyX(e.x);
        if (v >= 0) runOnJS(jsCommit)(v);
      });

    return Gesture.Race(pan, tap);
  }, [safeMax, step]);

  const fillStyle = useAnimatedStyle(() => ({
    width: Math.max(progress.value * trackW.value, 4),
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * trackW.value - THUMB / 2 }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={{ width: "100%", paddingVertical: 14 }}
        onLayout={(e) => {
          trackW.value = e.nativeEvent.layout.width;
        }}
      >
        <View style={{ width: "100%", height: 8, borderRadius: 999, backgroundColor: trackColor }}>
          <Animated.View
            style={[
              { position: "absolute", left: 0, top: 0, height: 8, borderRadius: 999, backgroundColor: color },
              fillStyle,
            ]}
          />
          <Animated.View
            style={[
              {
                position: "absolute",
                left: 0,
                top: -10,
                width: THUMB,
                height: THUMB,
                borderRadius: 999,
                backgroundColor: "#fff",
                borderWidth: 3,
                borderColor: color,
                shadowColor: "#0f172a",
                shadowOpacity: 0.15,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              },
              thumbStyle,
            ]}
          />
        </View>
      </View>
    </GestureDetector>
  );
}
