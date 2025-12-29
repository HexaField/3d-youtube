import { onMount, onCleanup, createEffect } from "solid-js";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { animationStore } from "../store/animationStore";

export default function ThreeScene() {
  let containerRef: HTMLDivElement | undefined;
  let mixer: THREE.AnimationMixer;
  let action: THREE.AnimationAction;
  const clock = new THREE.Clock();
  let renderer: THREE.WebGLRenderer;
  let camera: THREE.PerspectiveCamera;
  let scene: THREE.Scene;
  let model: THREE.Group;
  let reticle: THREE.Mesh;
  let hitTestSource: XRHitTestSource | null = null;
  let hitTestSourceRequested = false;
  let arButton: HTMLElement;
  let currentSession: XRSession | null = null;

  const { 
    isPlaying, 
    currentTime, 
    setCurrentTime, 
    setDuration, 
    setIsLoaded 
  } = animationStore;

  onMount(() => {
    if (!containerRef) return;

    // Scene Setup
    scene = new THREE.Scene();
    
    // Camera
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);
    
    // Lights
    const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1);
    light.position.set(0.5, 1, 0.25);
    scene.add(light);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(0, 5, 5);
    scene.add(dirLight);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    containerRef.appendChild(renderer.domElement);

    // Custom AR Button Logic
    const onSessionStarted = async (session: XRSession) => {
        session.addEventListener('end', onSessionEnded);
        renderer.xr.setReferenceSpaceType('local');
        await renderer.xr.setSession(session);
        currentSession = session;
        if (arButton) arButton.textContent = 'STOP AR';
        
        // Make background transparent for AR
        document.body.style.backgroundColor = 'transparent';
        if (containerRef) {
            containerRef.classList.remove('bg-gray-900');
            containerRef.style.background = 'transparent';
        }
    };
    
    const onSessionEnded = () => {
        currentSession = null;
        if (arButton) arButton.textContent = 'START AR';
        
        // Restore background
        document.body.style.backgroundColor = '';
        if (containerRef) {
            containerRef.classList.add('bg-gray-900');
            containerRef.style.background = '';
        }
    };

    const initAR = async () => {
        if ('xr' in navigator) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
            const nav = navigator as any;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment
            const isSupported = await nav.xr.isSessionSupported('immersive-ar');
            if (isSupported) {
                const button = document.createElement('button');
                button.textContent = 'START AR';
                button.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-black/50 text-white border border-white rounded font-bold hover:bg-black/70 transition cursor-pointer';
                
                button.onclick = async () => {
                    if (currentSession === null) {
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment
                        const session = await nav.xr.requestSession('immersive-ar', {
                            requiredFeatures: ['hit-test', 'dom-overlay'],
                            optionalFeatures: ['local-floor', 'bounded-floor'],
                            domOverlay: { root: document.body }
                        });
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                        void onSessionStarted(session);
                    } else {
                        void currentSession.end();
                    }
                };
                document.body.appendChild(button);
                arButton = button;
            }
        }
    };
    
    void initAR();

    // Reticle for AR placement (visual guide)
    reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial()
    );
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);

    // Load Model
    const loader = new GLTFLoader();
    loader.load(
      'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
      (gltf) => {
        model = gltf.scene;
        
        // Calculate bounding box to center and place correctly
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        
        // Center the model object itself
        model.position.x += (model.position.x - center.x);
        model.position.y += (model.position.y - center.y + size.y / 2); // Pivot at bottom
        model.position.z += (model.position.z - center.z);

        // Initial position for non-AR view
        model.position.set(0, -1, -4);
        model.scale.set(0.5, 0.5, 0.5);

        scene.add(model);

        // Animation Setup
        mixer = new THREE.AnimationMixer(model);
        const clips = gltf.animations;
        const clip = THREE.AnimationClip.findByName(clips, 'Dance') || clips[0];
        
        if (clip) {
          action = mixer.clipAction(clip);
          action.play();
          setDuration(clip.duration);
        }

        setIsLoaded(true);
      }
    );

    // Resize Handler
    const onWindowResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onWindowResize);

    // AR Session Start Handler
    renderer.xr.addEventListener('sessionstart', () => {
        // When AR starts, we want to place the model in front of the user.
        // In 'local-floor', the origin is where the user started.
        // We'll place it 2 meters in front (z = -2).
        if (model) {
            model.position.set(0, 0, -2);
            model.scale.set(0.2, 0.2, 0.2); // Scale down for AR usually
            model.lookAt(0, 0, 0); // Look at origin (user)
        }
    });

    // AR Interaction (Tap to move)
    function onSelect() {
      if (reticle.visible && model) {
        model.position.setFromMatrixPosition(reticle.matrix);
        // Make model look at camera (user)
        // We need to get camera position in world space
        const cameraPos = new THREE.Vector3();
        camera.getWorldPosition(cameraPos);
        // Keep model upright, only rotate Y
        model.lookAt(cameraPos.x, model.position.y, cameraPos.z);
      }
    }
    
    const controller = renderer.xr.getController(0);
    controller.addEventListener('select', onSelect);
    scene.add(controller);

    // Render Loop
    renderer.setAnimationLoop((_, frame) => {
      const delta = clock.getDelta();

      if (mixer) {
        if (isPlaying()) {
           mixer.update(delta);
           if (action) setCurrentTime(action.time);
        } else {
           // If paused, we don't update mixer time automatically
        }
        
        // Loop logic
        if (action && action.time >= action.getClip().duration) {
            action.time = 0;
            if (!action.loop) { // If loop is false (default is true usually)
                // setIsPlaying(false);
            }
        }
      }

      // AR Hit Test
      if (frame) {
        const referenceSpace = renderer.xr.getReferenceSpace();
        const session = renderer.xr.getSession();

        if (hitTestSourceRequested === false && session && referenceSpace) {
          void session.requestReferenceSpace('viewer').then((referenceSpace) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
            const sessionAny = session as any;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
            if (sessionAny.requestHitTestSource) {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
                void sessionAny.requestHitTestSource({ space: referenceSpace }).then((source: XRHitTestSource) => {
                    hitTestSource = source;
                });
            }
          });
          session.addEventListener('end', () => {
            hitTestSourceRequested = false;
            hitTestSource = null;
          });
          hitTestSourceRequested = true;
        }

        if (hitTestSource && referenceSpace) {
          const hitTestResults = frame.getHitTestResults(hitTestSource);
          if (hitTestResults.length > 0) {
            const hit = hitTestResults[0];
            reticle.visible = true;
            reticle.matrix.fromArray(hit.getPose(referenceSpace)!.transform.matrix);
          } else {
            reticle.visible = false;
          }
        }
      }

      renderer.render(scene, camera);
    });

    onCleanup(() => {
      window.removeEventListener('resize', onWindowResize);
      renderer.dispose();
      if (arButton && arButton.parentNode) {
        arButton.parentNode.removeChild(arButton);
      }
    });
  });

  // Effect to handle scrubbing
  createEffect(() => {
    const time = currentTime();
    // If we are NOT playing, we assume the user might be scrubbing.
    // We update the mixer to show the frame at 'time'.
    if (mixer && action && !isPlaying()) {
        action.time = time;
        mixer.update(0);
    }
  });

  return <div ref={containerRef} class="w-full h-screen bg-gray-900" />;
}
