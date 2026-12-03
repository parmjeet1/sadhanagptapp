import React, { useRef, useMemo, useState, useEffect } from "react";
import { Animated, PanResponder, Dimensions } from "react-native";

/**
 * Mobile port of web components/shared/DraggableFloating.jsx.
 *
 * Wraps a floating (absolutely positioned) button so the user can press, hold and drag it anywhere on screen.
 * - The caller controls where it STARTS: pass `style` with `position: "absolute", bottom, right, zIndex`.
 * - A plain tap still reaches the child (Pressable). Only once the finger moves more than DRAG_THRESHOLD px does
 *   the wrapper take over the gesture, so releasing after a drag never fires the child's onPress.
 * - The icon is kept on screen (EDGE px margin) and above the bottom navigation bar (`bottomInset` px).
 * - The dropped position is remembered per `storageKey` in memory only: it stays while moving between screens
 *   but resets to the default spot after the app restarts (same as web).
 *
 * Props: storageKey, style, bottomInset (default 88), topInset (default 40), pointerEvents, children.
 */

import { isFloatingHidden, subscribeFloatingHidden } from "../lib/floatingVisibility";

const DRAG_THRESHOLD = 6;
const EDGE = 8;

const sessionOffsets = new Map();

export default function DraggableFloating({ storageKey, style, bottomInset = 88, topInset = 40, children, ...rest }) {
  const saved = sessionOffsets.get(storageKey) || { x: 0, y: 0 };
  const pan = useRef(new Animated.ValueXY(saved)).current;
  const offsetRef = useRef(saved);
  const originRef = useRef(saved);
  const boundsRef = useRef(null);
  const viewRef = useRef(null);
  const [hidden, setHidden] = useState(isFloatingHidden());
  useEffect(() => subscribeFloatingHidden(setHidden), []);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        // Take over only once the finger really moves, so taps still reach the child button.
        onMoveShouldSetPanResponder: (_e, g) => Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          originRef.current = offsetRef.current;
          boundsRef.current = null;
          viewRef.current?.measureInWindow?.((x, y, w, h) => {
            if (!w && !h) return;
            const { width, height } = Dimensions.get("window");
            const baseLeft = x - offsetRef.current.x;
            const baseTop = y - offsetRef.current.y;
            const minX = EDGE - baseLeft;
            const maxX = width - EDGE - (baseLeft + w);
            const minY = topInset - baseTop;
            const maxY = height - bottomInset - (baseTop + h);
            boundsRef.current = {
              minX: Math.min(minX, maxX),
              maxX: Math.max(minX, maxX),
              minY: Math.min(minY, maxY),
              maxY: Math.max(minY, maxY),
            };
          });
        },
        onPanResponderMove: (_e, g) => {
          let x = originRef.current.x + g.dx;
          let y = originRef.current.y + g.dy;
          const b = boundsRef.current;
          if (b) {
            x = Math.min(Math.max(x, b.minX), b.maxX);
            y = Math.min(Math.max(y, b.minY), b.maxY);
          }
          offsetRef.current = { x, y };
          pan.setValue({ x, y });
        },
        onPanResponderRelease: () => {
          sessionOffsets.set(storageKey, offsetRef.current);
        },
        onPanResponderTerminate: () => {
          sessionOffsets.set(storageKey, offsetRef.current);
        },
      }),
    [pan, storageKey, bottomInset, topInset]
  );

  return (
    <Animated.View
      ref={viewRef}
      collapsable={false}
      {...rest}
      {...responder.panHandlers}
      style={[style, { transform: pan.getTranslateTransform() }, hidden && { opacity: 0 }]}
      pointerEvents={hidden ? "none" : rest.pointerEvents}
    >
      {children}
    </Animated.View>
  );
}
