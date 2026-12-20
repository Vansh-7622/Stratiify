import type { Transition } from "framer-motion";

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const TRANSITION_PAGE: Transition = {
  duration: 0.18,
  ease: MOTION_EASE,
};

export const TRANSITION_DROPDOWN: Transition = {
  duration: 0.14,
  ease: MOTION_EASE,
};

export const TRANSITION_MODAL: Transition = {
  duration: 0.18,
  ease: MOTION_EASE,
};

export const TRANSITION_SIDEBAR: Transition = {
  duration: 0.18,
  ease: MOTION_EASE,
};

