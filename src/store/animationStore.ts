import { createSignal, createRoot } from "solid-js";

function createAnimationStore() {
  const [isPlaying, setIsPlaying] = createSignal(true);
  const [currentTime, setCurrentTime] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [isLoaded, setIsLoaded] = createSignal(false);

  return {
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    isLoaded,
    setIsLoaded,
  };
}

export const animationStore = createRoot(createAnimationStore);
