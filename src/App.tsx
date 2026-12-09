import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';

import {
  DEFAULT_SAVE_STATE,
  SceneId,
  UniverseSaveState,
  WORLD_METADATA,
  WORLD_ORDER,
  WorldActionCue,
  WorldKey
} from './types/universe';
import { universeAudio } from './audio/UniverseAudioEngine';
import { PortalTunnel } from './components/three/PortalTunnel';
import { DreamerWisp } from './components/three/DreamerWisp';
import { OpeningScene } from './worlds/OpeningScene';
import { FrozenCityWorld } from './worlds/FrozenCityWorld';
import { UpsideDownOceanWorld } from './worlds/UpsideDownOceanWorld';
import { BreathingForestWorld } from './worlds/BreathingForestWorld';
import { ImpossibleMachinesWorld } from './worlds/ImpossibleMachinesWorld';
import { LastStarWorld } from './worlds/LastStarWorld';
import { GrandFinaleWorld } from './worlds/GrandFinaleWorld';
import { CinematicHUD } from './components/ui/CinematicHUD';
import { SecretLetterOverlay } from './components/ui/SecretLetterOverlay';
import { LoadingScreen } from './components/ui/LoadingScreen';
import {
  getAncientBarkTextures,
  getBrushedMetalTextures,
  getCityFacadeTextures,
  getClockDialTexture,
  getCrackedPlanetTextures
} from './utils/proceduralTextures';

const STORAGE_KEY = 'day14_netraa_universe_v1';

function loadSaveState(): UniverseSaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE_STATE;
    const parsed = JSON.parse(raw) as Partial<UniverseSaveState>;
    const restored = { ...DEFAULT_SAVE_STATE.restoredDreams, ...(parsed.restoredDreams || {}) };
    const allFive = WORLD_ORDER.every((k) => restored[k]);
    return {
      ...DEFAULT_SAVE_STATE,
      ...parsed,
      restoredDreams: restored,
      finaleUnlocked: allFive
    };
  } catch {
    return DEFAULT_SAVE_STATE;
  }
}

export function App() {
  const [saveState, setSaveState] = useState<UniverseSaveState>(() => loadSaveState());
  const [loadingProgress, setLoadingProgress] = useState(15);
  const [loadingVisible, setLoadingVisible] = useState(true);

  const [openingStage, setOpeningStage] = useState(0);
  const [finaleStage, setFinaleStage] = useState(0);
  const [storyMessage, setStoryMessage] = useState<string | null>(null);
  const [actionCue, setActionCue] = useState<WorldActionCue | null>(null);
  const [portalActive, setPortalActive] = useState(false);
  const [portalColor, setPortalColor] = useState('#F3C969');
  const [letterOpen, setLetterOpen] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(
    () => typeof window !== 'undefined' && (window.innerWidth < 768 || navigator.maxTouchPoints > 0)
  );

  useEffect(() => {
    const onResize = () => {
      setIsMobileDevice(window.innerWidth < 768 || navigator.maxTouchPoints > 0);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pre-warm procedural PBR textures cleanly with progress feedback
  useEffect(() => {
    const steps = [
      () => getCrackedPlanetTextures(),
      () => getCityFacadeTextures(),
      () => getBrushedMetalTextures(),
      () => getAncientBarkTextures(),
      () => getClockDialTexture()
    ];

    let idx = 0;
    const timer = window.setInterval(() => {
      if (idx < steps.length) {
        steps[idx]();
        idx++;
        setLoadingProgress(25 + idx * 15);
      } else {
        window.clearInterval(timer);
        setLoadingProgress(100);
        window.setTimeout(() => setLoadingVisible(false), 450);
      }
    }, 90);

    return () => window.clearInterval(timer);
  }, []);

  // Persist save state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saveState));
    } catch {
      // Ignore storage quota errors
    }
  }, [saveState]);

  // Sync audio state
  useEffect(() => {
    universeAudio.setMuted(saveState.soundMuted);
    universeAudio.setVolume(saveState.soundVolume);
    const cur = saveState.currentScene;
    const isAwake =
      cur !== 'opening' &&
      cur !== 'finale' &&
      saveState.restoredDreams[cur as WorldKey];
    universeAudio.setScene(cur, isAwake);
  }, [saveState.currentScene, saveState.restoredDreams, saveState.soundMuted, saveState.soundVolume]);

  useEffect(() => {
    universeAudio.setLetterMode(letterOpen);
  }, [letterOpen]);

  // Opening sequence narrative pacing
  useEffect(() => {
    if (saveState.currentScene !== 'opening' || loadingVisible) return;
    setOpeningStage(0);
    const t1 = window.setTimeout(() => setOpeningStage(1), 2800);
    const t2 = window.setTimeout(() => setOpeningStage(2), 5600);
    const t3 = window.setTimeout(() => setOpeningStage(3), 7800);
    const t4 = window.setTimeout(() => setOpeningStage(4), 9600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [saveState.currentScene, loadingVisible]);

  // Grand Finale sequence pacing
  useEffect(() => {
    if (saveState.currentScene !== 'finale') return;
    setFinaleStage(0);
    const t1 = window.setTimeout(() => setFinaleStage(1), 2200);
    const t2 = window.setTimeout(() => setFinaleStage(2), 5400);
    const t3 = window.setTimeout(() => setFinaleStage(3), 8600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [saveState.currentScene]);

  const startAudioOnInteraction = useCallback(() => {
    universeAudio.initAndStart();
  }, []);

  const travelToScene = useCallback(
    (targetScene: SceneId) => {
      startAudioOnInteraction();
      if (targetScene === 'finale') {
        const allRestored = WORLD_ORDER.every((k) => saveState.restoredDreams[k]);
        if (!allRestored) return;
      }

      const targetMeta = WORLD_METADATA[targetScene];
      setPortalColor(targetMeta.themeColor);
      setPortalActive(true);
      setStoryMessage(null);
      setActionCue(null);
      setLetterOpen(false);
      universeAudio.playPortalWarp();

      window.setTimeout(() => {
        setSaveState((prev) => ({
          ...prev,
          currentScene: targetScene,
          visitedWorlds: prev.visitedWorlds.includes(targetScene)
            ? prev.visitedWorlds
            : [...prev.visitedWorlds, targetScene]
        }));
      }, 950);

      window.setTimeout(() => {
        setPortalActive(false);
      }, 2100);
    },
    [saveState.restoredDreams, startAudioOnInteraction]
  );

  const handleRestoreDream = useCallback(
    (world: WorldKey) => {
      startAudioOnInteraction();
      const worldIndex = WORLD_ORDER.indexOf(world) + 1;
      universeAudio.playDreamRestored(worldIndex);

      setSaveState((prev) => {
        const nextDreams = { ...prev.restoredDreams, [world]: true };
        const allFive = WORLD_ORDER.every((k) => nextDreams[k]);
        universeAudio.setScene(world, true);
        return {
          ...prev,
          restoredDreams: nextDreams,
          finaleUnlocked: allFive
        };
      });
    },
    [startAudioOnInteraction]
  );

  const handleReplay = useCallback(() => {
    startAudioOnInteraction();
    setLetterOpen(false);
    setStoryMessage(null);
    setSaveState((prev) => ({
      ...DEFAULT_SAVE_STATE,
      soundMuted: prev.soundMuted,
      soundVolume: prev.soundVolume
    }));
  }, [startAudioOnInteraction]);

  const activeMeta = WORLD_METADATA[saveState.currentScene];

  return (
    <div
      onPointerDown={startAudioOnInteraction}
      className="relative w-full h-full bg-[#03050C] overflow-hidden"
    >
      <LoadingScreen progress={loadingProgress} visible={loadingVisible} />

      <Canvas
        shadows={!isMobileDevice}
        dpr={isMobileDevice ? [1, 1.5] : [1, 2]}
        camera={{ position: [6.5, 3, 29], fov: 48, near: 0.1, far: 300 }}
        gl={{
          antialias: !isMobileDevice,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08
        }}
      >
        <Suspense fallback={null}>
          {saveState.currentScene === 'opening' && (
            <OpeningScene stage={openingStage} enteringPortal={portalActive} />
          )}

          {saveState.currentScene === 'city' && (
            <FrozenCityWorld
              restored={saveState.restoredDreams.city}
              onMessage={setStoryMessage}
              onRestore={() => handleRestoreDream('city')}
              onEnterNextWorld={() => travelToScene('ocean')}
              onActionCue={setActionCue}
            />
          )}

          {saveState.currentScene === 'ocean' && (
            <UpsideDownOceanWorld
              restored={saveState.restoredDreams.ocean}
              onMessage={setStoryMessage}
              onRestore={() => handleRestoreDream('ocean')}
              onEnterNextWorld={() => travelToScene('forest')}
              onActionCue={setActionCue}
            />
          )}

          {saveState.currentScene === 'forest' && (
            <BreathingForestWorld
              restored={saveState.restoredDreams.forest}
              onMessage={setStoryMessage}
              onRestore={() => handleRestoreDream('forest')}
              onEnterNextWorld={() => travelToScene('machines')}
              onActionCue={setActionCue}
            />
          )}

          {saveState.currentScene === 'machines' && (
            <ImpossibleMachinesWorld
              restored={saveState.restoredDreams.machines}
              onMessage={setStoryMessage}
              onRestore={() => handleRestoreDream('machines')}
              onEnterNextWorld={() => travelToScene('star')}
              onActionCue={setActionCue}
            />
          )}

          {saveState.currentScene === 'star' && (
            <LastStarWorld
              restored={saveState.restoredDreams.star}
              onMessage={setStoryMessage}
              onRestore={() => handleRestoreDream('star')}
              onEnterFinale={() => travelToScene('finale')}
              onActionCue={setActionCue}
            />
          )}

          {saveState.currentScene === 'finale' && (
            <GrandFinaleWorld stage={finaleStage} letterOpen={letterOpen} />
          )}

          {!isMobileDevice && <DreamerWisp color={activeMeta.themeColor} />}
          <PortalTunnel active={portalActive} color={portalColor} />

          <EffectComposer multisampling={isMobileDevice ? 0 : 4}>
            <Bloom
              intensity={0.72}
              luminanceThreshold={0.72}
              luminanceSmoothing={0.35}
              mipmapBlur
            />
            <Vignette eskil={false} offset={0.2} darkness={0.58} />
          </EffectComposer>
        </Suspense>
      </Canvas>

      <CinematicHUD
        currentScene={saveState.currentScene}
        openingStage={openingStage}
        finaleStage={finaleStage}
        restoredDreams={saveState.restoredDreams}
        visitedWorlds={saveState.visitedWorlds}
        finaleUnlocked={saveState.finaleUnlocked}
        storyMessage={storyMessage}
        actionCue={actionCue}
        muted={saveState.soundMuted}
        volume={saveState.soundVolume}
        letterOpen={letterOpen}
        onEnterUnknown={() => travelToScene('city')}
        onSelectScene={travelToScene}
        onToggleMute={() => {
          startAudioOnInteraction();
          setSaveState((prev) => ({ ...prev, soundMuted: !prev.soundMuted }));
        }}
        onChangeVolume={(vol) => {
          startAudioOnInteraction();
          setSaveState((prev) => ({ ...prev, soundMuted: vol === 0, soundVolume: vol }));
        }}
        onOpenLetter={() => setLetterOpen(true)}
        onReplay={handleReplay}
        onAdvanceOpening={() => {
          startAudioOnInteraction();
          setOpeningStage((s) => Math.min(4, s + 1));
        }}
      />

      <SecretLetterOverlay
        visible={letterOpen}
        onClose={() => setLetterOpen(false)}
        onReplay={handleReplay}
        onReturnMainWorld={() => setLetterOpen(false)}
      />
    </div>
  );
}

export default App;
