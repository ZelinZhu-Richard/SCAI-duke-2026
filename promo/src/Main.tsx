// EqualVoice promo — main composition. Timeline lives in ./timeline (single source of truth).
import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { StoryCaption } from './theme';
import { FlashCut } from './lib/FlashCut';
import { SoundTrack } from './audio';
import { CAPTIONS, FLASH_SEAMS, SHOT_LIST, SHOTS, TOTAL } from './timeline';

export { SHOTS, TOTAL };

export const Main: React.FC<{ bgm?: boolean }> = ({ bgm = true }) => {
  return (
    <AbsoluteFill style={{ background: '#09121f' }}>
      {SHOT_LIST.map((s) => {
        const sh = SHOTS[s.id];
        const C = sh.component;
        return (
          <Sequence key={s.id} from={sh.from} durationInFrames={sh.dur} name={s.id}>
            <C />
          </Sequence>
        );
      })}
      {FLASH_SEAMS.map((id) => (
        <Sequence key={`flash-${id}`} from={SHOTS[id].from - 5} durationInFrames={10} name={`flash-${id}`}>
          <FlashCut duration={10} />
        </Sequence>
      ))}
      {CAPTIONS.map((c, i) => (
        <Sequence key={`cap-${i}`} from={SHOTS[c.shot].from + c.offset} durationInFrames={c.dur} name={`caption-${i}`}>
          <StoryCaption text={c.text} duration={c.dur} tone={c.tone} scrim={c.scrim} />
        </Sequence>
      ))}
      <SoundTrack bgm={bgm} />
    </AbsoluteFill>
  );
};
