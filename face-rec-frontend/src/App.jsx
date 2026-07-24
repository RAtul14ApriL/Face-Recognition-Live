import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import { Camera, UserPlus, Search, Cpu, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000';

export default function App() {
  const webcamRef = useRef(null);
  const [mode, setMode] = useState('recognize'); // 'enroll' or 'recognize'
  const [personName, setPersonName] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [recognizedPerson, setRecognizedPerson] = useState(null);
  const [isAutoScanning, setIsAutoScanning] = useState(false);

  // Convert Base64 Webcam image to Blob File
  const captureFrameToFile = () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return null;

    const byteString = atob(imageSrc.split(',')[1]);
    const mimeString = imageSrc.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    const blob = new Blob([ab], { type: mimeString });
    return new File([blob], 'webcam_frame.jpg', { type: mimeString });
  };

  // 1. COLLECT DATA & REGISTER FACE
  const handleEnroll = async () => {
    if (!personName.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter a person name first.' });
      return;
    }

    const file = captureFrameToFile();
    if (!file) return;

    setLoading(true);
    setStatusMessage(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', personName.trim());

    try {
      const res = await axios.post(`${API_BASE_URL}/enroll`, formData);
      setStatusMessage({ type: 'success', text: res.data.message });
      setPersonName('');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to enroll face.',
      });
    } finally {
      setLoading(false);
    }
  };

  // 2. RECOGNIZE FACE FROM WEBCAM
  const handleRecognize = useCallback(async () => {
    const file = captureFrameToFile();
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`${API_BASE_URL}/recognize`, formData);
      if (res.data.faces?.length > 0) {
        setRecognizedPerson(res.data.faces[0]);
      } else {
        setRecognizedPerson({ name: 'No Face Detected', similarity: 0 });
      }
    } catch (err) {
      console.error('Recognition error:', err);
    }
  }, []);

  // Continuous background recognition loop when active
  useEffect(() => {
    let interval = null;
    if (isAutoScanning && mode === 'recognize') {
      interval = setInterval(() => {
        handleRecognize();
      }, 1000); // Scans webcam frame every 1 second
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isAutoScanning, mode, handleRecognize]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <header className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-sm font-medium mb-3 border border-indigo-500/20">
          <Cpu className="w-4 h-4" /> Live AI Face Recognition
        </div>
        <h1 className="text-3xl font-extrabold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
          Webcam Face Registration & Recognition
        </h1>
      </header>

      {/* Mode Switcher */}
      <div className="flex justify-center gap-4 mb-8">
        <button
          onClick={() => { setMode('enroll'); setIsAutoScanning(false); }}
          className={`px-5 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all ${
            mode === 'enroll'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <UserPlus className="w-4 h-4" /> 1. Register / Collect Data
        </button>
        <button
          onClick={() => setMode('recognize')}
          className={`px-5 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all ${
            mode === 'recognize'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <Search className="w-4 h-4" /> 2. Live Recognition
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Webcam Feed Container */}
        <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-4 backdrop-blur-sm relative">
          <div className="relative rounded-xl overflow-hidden aspect-video bg-black flex items-center justify-center">
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              className="w-full h-full object-cover"
              videoConstraints={{ facingMode: 'user' }}
            />
          </div>

          <div className="mt-4">
            {mode === 'enroll' ? (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Enter Person Name (e.g. John Doe)"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={handleEnroll}
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-medium py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                  Capture & Save Face Data
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={handleRecognize}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4" /> Single Snapshot
                </button>
                <button
                  onClick={() => setIsAutoScanning(!isAutoScanning)}
                  className={`flex-1 font-medium py-2.5 rounded-xl flex items-center justify-center gap-2 border transition-all ${
                    isAutoScanning
                      ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                      : 'bg-slate-700/50 border-slate-600 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <RefreshCw className={`w-4 h-4 ${isAutoScanning ? 'animate-spin' : ''}`} />
                  {isAutoScanning ? 'Stop Live Loop' : 'Start Live Loop'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Info & Output Panel */}
        <div className="space-y-4">
          {statusMessage && (
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>{statusMessage.text}</div>
            </div>
          )}

          {mode === 'recognize' && (
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-6 backdrop-blur-sm">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Recognition Result
              </h3>

              {recognizedPerson ? (
                <div className="space-y-4">
                  <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-700">
                    <span className="text-xs text-slate-400 block mb-1">Identified As</span>
                    <div className="text-2xl font-bold text-white">
                      {recognizedPerson.name}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-slate-900/60 p-3 rounded-lg border border-slate-700/50">
                      <span className="text-xs text-slate-400 block mb-0.5">Similarity Score</span>
                      <span className="font-semibold text-indigo-400">
                        {(recognizedPerson.similarity * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="bg-slate-900/60 p-3 rounded-lg border border-slate-700/50">
                      <span className="text-xs text-slate-400 block mb-0.5">Status</span>
                      <span className={`font-semibold ${recognizedPerson.name !== 'Unknown' ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {recognizedPerson.name !== 'Unknown' ? 'Match Found' : 'Unrecognized'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm text-center py-8">
                  Click snapshot or start live loop to recognize face.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}