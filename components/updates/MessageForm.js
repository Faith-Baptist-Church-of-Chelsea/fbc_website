'use client';
import { startTransition, useActionState, useRef, useState } from 'react';
import { createMessage } from '@/app/robocall/actions.js';

// Phone calls use 8,000 samples a second, one channel. Converting here means
// nothing has to be processed while a call is under way.
async function toPhoneWav(blob) {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  await context.close();
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 8000), 8000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true); view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: 'audio/wav' });
}

export default function MessageForm({ count }) {
  const [state, action, busy] = useActionState(createMessage, null);
  const [kind, setKind] = useState('call');
  const [when, setWhen] = useState('now');
  const [audio, setAudio] = useState(null);
  const [preview, setPreview] = useState('');
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const [body, setBody] = useState('');
  const recorder = useRef(null);

  async function acceptAudio(blob) {
    setProblem('');
    try {
      const wav = await toPhoneWav(blob);
      setAudio(wav);
      setPreview(URL.createObjectURL(wav));
    } catch {
      setProblem('That file could not be read. Try an MP3, M4A or WAV file.');
    }
  }

  async function record() {
    if (recording) return recorder.current.stop();
    setProblem('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      recorder.current = new MediaRecorder(stream);
      recorder.current.ondataavailable = (e) => chunks.push(e.data);
      recorder.current.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        acceptAudio(new Blob(chunks, { type: recorder.current.mimeType }));
      };
      recorder.current.start();
      setRecording(true);
    } catch {
      setProblem('The microphone is blocked. Allow it in the browser, or upload a file.');
    }
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (kind === 'call' && audio) form.set('audio', audio, 'message.wav');
    const timing = when === 'now' ? 'now' : 'at the time you chose';
    if (!window.confirm(`Send this ${kind === 'call' ? 'phone call' : 'text'} to ${count} people ${timing}?`)) return;
    startTransition(() => action(form));
  }

  const choice = (value, current, set, label) => (
    <button type="button" className={`secondary ${current === value ? 'on' : ''}`} aria-pressed={current === value}
      onClick={() => set(value)}>{label}</button>
  );

  return (
    <form onSubmit={submit} className="card">
      {(state?.error || problem) && <p className="notice error" role="alert">{problem || state.error}</p>}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="when" value={when} />
      <div className="field row">{choice('call', kind, setKind, 'Phone call')}{choice('text', kind, setKind, 'Text message')}</div>

      {kind === 'call' ? (
        <>
          <div className="field">
            <label>Your recording</label>
            <div className="row">
              <button type="button" onClick={record}>{recording ? 'Stop recording' : 'Record'}</button>
              <span className="muted">or upload</span>
              <input type="file" accept="audio/*" aria-label="Upload audio" onChange={(e) => e.target.files[0] && acceptAudio(e.target.files[0])} />
            </div>
            {preview && <p><audio controls src={preview} /></p>}
          </div>
          <div className="field"><label htmlFor="title">Name it (only you see this)</label>
            <input id="title" name="title" type="text" placeholder="Snow cancellation" /></div>
        </>
      ) : (
        <div className="field"><label htmlFor="body">Message</label>
          <textarea id="body" name="body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          <span className="muted">“Reply STOP to stop.” is added for you. {body.length} characters.</span></div>
      )}

      <div className="field">
        <label>When</label>
        <div className="row">{choice('now', when, setWhen, 'Now')}{choice('later', when, setWhen, 'Schedule')}</div>
        {when === 'later' && <p><input type="datetime-local" name="sendAt" aria-label="Date and time" required />
          <span className="muted">Michigan time, between 9am and 8pm.</span></p>}
      </div>
      <button disabled={busy || recording || !count || (kind === 'call' && !audio)}>
        {busy ? 'Saving…' : when === 'now' ? `Send to ${count} people` : `Schedule for ${count} people`}
      </button>
    </form>
  );
}
