import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HiMiniPause,
  HiMiniPlay,
  HiMiniSpeakerWave,
  HiMiniSpeakerXMark,
} from 'react-icons/hi2';
import { MdFullscreen, MdFullscreenExit } from 'react-icons/md';

function formatTime(value) {
  if (!Number.isFinite(value)) return '0:00';
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function VideoPlayer({ src, className = '' }) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const syncTime = () => setCurrentTime(video.currentTime || 0);
    const syncDuration = () => setDuration(video.duration || 0);
    const syncPause = () => setPlaying(false);
    const syncPlay = () => setPlaying(true);

    video.addEventListener('timeupdate', syncTime);
    video.addEventListener('loadedmetadata', syncDuration);
    video.addEventListener('pause', syncPause);
    video.addEventListener('play', syncPlay);

    return () => {
      video.removeEventListener('timeupdate', syncTime);
      video.removeEventListener('loadedmetadata', syncDuration);
      video.removeEventListener('pause', syncPause);
      video.removeEventListener('play', syncPlay);
    };
  }, [src]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  const progress = useMemo(
    () => (duration ? Math.min(100, (currentTime / duration) * 100) : 0),
    [currentTime, duration]
  );

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      await video.play();
    } else {
      video.pause();
    }
  };

  const handleSeek = (event) => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = Number(event.target.value);
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;

    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    await containerRef.current.requestFullscreen();
  };

  return (
    <div className={`custom-video-player ${className}`.trim()} ref={containerRef}>
      <video ref={videoRef} src={src} className="custom-video-element" onClick={togglePlay} playsInline />
      <div className="custom-video-overlay" />
      <div className="custom-video-controls">
        <button type="button" className="video-control-button primary" onClick={togglePlay}>
          {playing ? <HiMiniPause /> : <HiMiniPlay />}
        </button>
        <div className="video-progress-group">
          <input
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={handleSeek}
            className="video-progress-input"
            style={{ '--progress': `${progress}%` }}
          />
          <div className="video-time">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
        <button type="button" className="video-control-button" onClick={() => setMuted((current) => !current)}>
          {muted || volume === 0 ? <HiMiniSpeakerXMark /> : <HiMiniSpeakerWave />}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={muted ? 0 : volume}
          onChange={(event) => {
            const nextVolume = Number(event.target.value);
            setVolume(nextVolume);
            setMuted(nextVolume === 0);
          }}
          className="video-volume-input"
          style={{ '--progress': `${(muted ? 0 : volume) * 100}%` }}
        />
        <button type="button" className="video-control-button" onClick={toggleFullscreen}>
          {isFullscreen ? <MdFullscreenExit /> : <MdFullscreen />}
        </button>
      </div>
    </div>
  );
}

export default VideoPlayer;
