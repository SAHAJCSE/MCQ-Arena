import { useState } from 'react';
import { DinoRunnerGame } from './DinoRunnerGame';
import { FlappyBirdGame } from './FlappyBirdGame';

interface MiniGameArcadeProps {
  offlineMode?: boolean;
  dinoTitle?: string;
  flappyTitle?: string;
}

export function MiniGameArcade({
  offlineMode = false,
  dinoTitle,
  flappyTitle,
}: MiniGameArcadeProps) {
  const [activeGame, setActiveGame] = useState<'dino' | 'flappy'>('dino');

  if (activeGame === 'flappy') {
    return (
      <FlappyBirdGame
        offlineMode={offlineMode}
        title={flappyTitle}
        nextGameLabel="Dino Run"
        onNextGame={() => setActiveGame('dino')}
      />
    );
  }

  return (
    <DinoRunnerGame
      offlineMode={offlineMode}
      title={dinoTitle}
      nextGameLabel="Flappy Bird"
      onNextGame={() => setActiveGame('flappy')}
    />
  );
}
