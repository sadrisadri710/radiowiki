import { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';

const RECORD_MS = 4000;
const SAMPLE_MS = 350;
const MIN_SAMPLES = 5;
// Simple liveness check: the nose must move sideways by this share of the face width while recording.
const MIN_HEAD_TURN = 0.08;

let modelsPromise;
function loadModels() {
  if (!modelsPromise) {
    const url = `${import.meta.env.BASE_URL}models`;
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(url),
      faceapi.nets.faceLandmark68Net.loadFromUri(url),
      faceapi.nets.faceRecognitionNet.loadFromUri(url),
    ]);
  }
  return modelsPromise;
}

function pickMime() {
  for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) {
    if (window.MediaRecorder?.isTypeSupported?.(m)) return m;
  }
  return '';
}

/**
 * Records a short face video and computes an averaged 128-d face descriptor.
 * Calls onCapture({ video: Blob, descriptor: number[] }).
 */
export default function FaceCapture({ onCapture, buttonLabel = 'Yüz kaydını başlat' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState('init'); // init | ready | recording | done | error
  const [message, setMessage] = useState('Kamera ve yüz modeli hazırlanıyor…');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [stream] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false }),
          loadModels(),
        ]);
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setState('ready');
        setMessage('Yüzünüz çerçevede ve iyi aydınlatılmış olsun.');
      } catch (e) {
        setState('error');
        setMessage(`Kameraya erişilemedi: ${e.message}`);
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function record() {
    setState('recording');
    setMessage('Kayıt sürüyor: başınızı yavaşça sağa ve sola çevirin…');
    const mimeType = pickMime();
    const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise((r) => { recorder.onstop = r; });
    recorder.start();

    const descriptors = [];
    const noseOffsets = [];
    const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
    const started = Date.now();
    while (Date.now() - started < RECORD_MS) {
      const det = await faceapi.detectSingleFace(videoRef.current, opts).withFaceLandmarks().withFaceDescriptor();
      if (det) {
        descriptors.push(det.descriptor);
        const box = det.detection.box;
        const nose = det.landmarks.getNose()[3];
        noseOffsets.push((nose.x - (box.x + box.width / 2)) / box.width);
      }
      await new Promise((r) => setTimeout(r, SAMPLE_MS));
    }
    recorder.stop();
    await stopped;

    const turn = noseOffsets.length ? Math.max(...noseOffsets) - Math.min(...noseOffsets) : 0;
    if (descriptors.length < MIN_SAMPLES) {
      setState('ready');
      setMessage('Yüzünüz yeterince net algılanamadı. Işığı artırıp tekrar deneyin.');
      return;
    }
    if (turn < MIN_HEAD_TURN) {
      setState('ready');
      setMessage('Baş hareketi algılanamadı. Kayıt sırasında başınızı sağa ve sola çevirin.');
      return;
    }
    const avg = new Array(128).fill(0);
    for (const d of descriptors) for (let i = 0; i < 128; i++) avg[i] += d[i] / descriptors.length;
    setState('done');
    setMessage('Yüz kaydı alındı.');
    onCapture({ video: new Blob(chunks, { type: recorder.mimeType || 'video/webm' }), descriptor: avg });
  }

  return (
    <div className="face-capture">
      <video ref={videoRef} muted playsInline className={state === 'recording' ? 'recording' : ''} />
      <p className={state === 'error' ? 'error' : 'hint'}>{message}</p>
      {(state === 'ready' || state === 'done') && (
        <button type="button" onClick={record}>{state === 'done' ? 'Tekrar kaydet' : buttonLabel}</button>
      )}
    </div>
  );
}
