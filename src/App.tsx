import type { Component } from 'solid-js'
import ThreeScene from './components/ThreeScene'
import PlayerControls from './components/PlayerControls'

const App: Component = () => {
  return (
    <div class="relative w-full h-screen overflow-hidden">
      <ThreeScene />
      <PlayerControls />
    </div>
  )
}

export default App
