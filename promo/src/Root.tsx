import React from 'react';
import { Composition, Folder } from 'remotion';
import { Main, TOTAL } from './Main';
import './theme';
import { BezierSourceConvergeMerge, BEZIER_SOURCE_CONVERGE_MERGE_DURATION } from './ref/BezierSourceConvergeMerge';
import { BlurSlide, BLUR_SLIDE_DURATION } from './ref/BlurSlide';
import { ChipGridSingleSelectBlackout, CHIP_GRID_SINGLE_SELECT_BLACKOUT_DURATION } from './ref/ChipGridSingleSelectBlackout';
import { CraneRiseReveal, CRANE_RISE_REVEAL_DURATION } from './ref/CraneRiseReveal';
import { LetterspaceMaterialize, LETTERSPACE_MATERIALIZE_DURATION } from './ref/LetterspaceMaterialize';
import { PullBackIsolation, PULL_BACK_ISOLATION_DURATION } from './ref/PullBackIsolation';
import { ScanlineAnnotateFocus, SCANLINE_ANNOTATE_FOCUS_DURATION } from './ref/ScanlineAnnotateFocus';
import { TypewriterErrorRetype, TYPEWRITER_ERROR_RETYPE_DURATION } from './ref/TypewriterErrorRetype';
import { VoiceWaveformLive, VOICE_WAVEFORM_LIVE_DURATION } from './ref/VoiceWaveformLive';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="EqualVoicePromo" component={Main} durationInFrames={TOTAL} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
    <Folder name="Reference">
      <Composition id="Ref-BezierSourceConvergeMerge" component={BezierSourceConvergeMerge} durationInFrames={BEZIER_SOURCE_CONVERGE_MERGE_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-BlurSlide" component={BlurSlide} durationInFrames={BLUR_SLIDE_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-ChipGridSingleSelectBlackout" component={ChipGridSingleSelectBlackout} durationInFrames={CHIP_GRID_SINGLE_SELECT_BLACKOUT_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-CraneRiseReveal" component={CraneRiseReveal} durationInFrames={CRANE_RISE_REVEAL_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-LetterspaceMaterialize" component={LetterspaceMaterialize} durationInFrames={LETTERSPACE_MATERIALIZE_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-PullBackIsolation" component={PullBackIsolation} durationInFrames={PULL_BACK_ISOLATION_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-ScanlineAnnotateFocus" component={ScanlineAnnotateFocus} durationInFrames={SCANLINE_ANNOTATE_FOCUS_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-TypewriterErrorRetype" component={TypewriterErrorRetype} durationInFrames={TYPEWRITER_ERROR_RETYPE_DURATION} fps={30} width={1920} height={1080} />
      <Composition id="Ref-VoiceWaveformLive" component={VoiceWaveformLive} durationInFrames={VOICE_WAVEFORM_LIVE_DURATION} fps={30} width={1920} height={1080} />
    </Folder>
  </>
);
