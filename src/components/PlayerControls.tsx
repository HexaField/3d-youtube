import { animationStore } from "../store/animationStore";
import { Show } from "solid-js";

export default function PlayerControls() {
  const { 
    isPlaying, 
    setIsPlaying, 
    currentTime, 
    setCurrentTime, 
    duration, 
    isLoaded 
  } = animationStore;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSeek = (e: Event) => {
    const target = e.target as HTMLInputElement;
    const time = parseFloat(target.value);
    setIsPlaying(false); // Pause while scrubbing
    setCurrentTime(time);
  };

  return (
    <Show when={isLoaded()}>
      <div class="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white z-10">
        <div class="max-w-4xl mx-auto flex flex-col gap-2">
          {/* Progress Bar */}
          <div class="relative w-full h-2 bg-gray-600 rounded cursor-pointer group">
            <input
              type="range"
              min="0"
              max={duration()}
              step="0.01"
              value={currentTime()}
              onInput={handleSeek}
              class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
            />
            <div 
              class="absolute top-0 left-0 h-full bg-red-600 rounded pointer-events-none z-10"
              style={{ width: `${(currentTime() / duration()) * 100}%` }}
            />
            <div class="absolute top-0 left-0 w-full h-full bg-gray-700 rounded -z-0" />
          </div>

          {/* Controls */}
          <div class="flex items-center justify-between mt-2">
            <div class="flex items-center gap-4">
              <button 
                onClick={() => setIsPlaying(!isPlaying())}
                class="p-2 hover:bg-white/20 rounded-full transition"
              >
                {isPlaying() ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                )}
              </button>
              
              <div class="text-sm font-medium">
                {formatTime(currentTime())} / {formatTime(duration())}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
