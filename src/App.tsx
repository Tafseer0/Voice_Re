/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  Square, 
  Play, 
  Pause, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Settings, 
  LogOut, 
  User, 
  ChevronRight,
  Upload,
  Scissors,
  ChevronLeft,
  LayoutDashboard,
  RotateCw
} from 'lucide-react';
import audioBufferToWav from 'audiobuffer-to-wav';

// --- Types ---
interface UserSession {
  id: string;
  name: string;
  role: string;
}

interface Task {
  userId: string;
  script: string;
  status: string;
  driveUrl: string;
  date: string;
  taskId: string;
  row: number;
}

// --- Components ---

function LoginScreen({ onLogin }: { onLogin: (u: UserSession) => void }) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password }),
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        onLogin(data);
      } else {
        const err = await res.json();
        setError(err.error || 'Login failed');
      }
    } catch (err) {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-xl bg-[var(--surface)] p-10 border border-[var(--border)] shadow-2xl"
      >
        <div className="mb-10 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_0_20px_rgba(255,59,48,0.3)] overflow-hidden border-2 border-[var(--accent)]">
            <img src="/logo.png" alt="SL" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div className="text-2xl font-black italic logo-fallback">SL</div>
          </div>
          <h1 className="text-3xl font-black tracking-tighter text-white uppercase italic">Spire<span className="text-[var(--accent)]">Lab</span></h1>
          <p className="text-[10px] text-[var(--text-dim)] mt-2 font-mono uppercase tracking-[3px]">Acoustic Precision Monitoring</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.1em] text-[var(--text-dim)] font-mono mb-2">Operator ID</label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg)] px-4 py-3 text-[var(--text)] focus:outline-none border border-[var(--border)] focus:border-[var(--accent)] font-mono text-sm transition-colors"
              placeholder="0001"
              required
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.1em] text-[var(--text-dim)] font-mono mb-2">Access Key</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg)] px-4 py-3 text-[var(--text)] focus:outline-none border border-[var(--border)] focus:border-[var(--accent)] font-mono text-sm transition-colors"
              placeholder="••••••••"
              required
            />
          </div>
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-4 text-[10px] uppercase font-mono text-[var(--accent)] border border-[var(--accent)]/20">
              <AlertCircle size={14} />
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--accent)] py-4 font-bold text-white uppercase tracking-[0.1em] text-xs transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Initialize Session'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

function TaskList({ tasks, onSelect, user, onRefresh }: { tasks: Task[], onSelect: (t: Task) => void, user: UserSession, onRefresh: () => void }) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  return (
    <div className="max-w-2xl mx-auto w-full space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[11px] font-mono font-bold text-[var(--text-dim)] uppercase tracking-[0.2em]">Assignment Queue // {tasks.length} Files</h2>
        <button 
          onClick={handleRefresh}
          className={`text-[var(--text-dim)] hover:text-white transition-all flex items-center gap-2 font-mono text-[9px] uppercase tracking-widest ${isRefreshing ? 'animate-spin' : ''}`}
        >
          <RotateCw size={12} /> Sync
        </button>
      </div>
      
      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-12 text-center bg-[var(--surface)]/30">
          <div className="flex justify-center mb-4 opacity-20">
            <RotateCw size={40} className="text-white" />
          </div>
          <div className="text-[var(--text-dim)] font-mono text-[10px] uppercase tracking-[0.3em] mb-2">
            No sequences assigned
          </div>
          <p className="text-[9px] text-[var(--text-dim)]/50 font-mono lower-case">Check your UserID in the sheet</p>
          <button 
            onClick={handleRefresh}
            className="mt-6 px-6 py-2 rounded border border-[var(--border)] text-[9px] uppercase tracking-widest text-white hover:bg-white/5 transition-colors"
          >
            Force Sync
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <motion.div
              key={task.taskId}
              whileHover={{ x: 4, backgroundColor: 'rgba(255,255,255,0.02)' }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(task)}
              className="group cursor-pointer rounded-xl bg-[var(--surface)] p-3.5 transition-all border border-[var(--border)] hover:border-[var(--accent)] flex items-center gap-4 shadow-sm"
            >
              <div className={`h-9 w-9 rounded-lg ${task.status === 'completed' ? 'bg-[var(--success)]' : 'bg-[var(--bg)]'} flex items-center justify-center flex-shrink-0 border border-[var(--border)] group-hover:border-[var(--accent)]/30 transition-colors`}>
                {task.status === 'completed' ? <CheckCircle2 size={18} className="text-white" /> : <Play size={18} className="text-white" fill="currentColor" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-[8px] font-mono uppercase tracking-wider font-bold ${task.status === 'completed' ? 'text-[var(--success)]' : 'text-[var(--accent)]'}`}>
                    {task.status || 'pending'}
                  </span>
                  <span className="text-[8px] text-[var(--border)] px-1">|</span>
                  <span className="text-[8px] font-mono text-[var(--text-dim)] uppercase">Sequence #{task.taskId.slice(-4)}</span>
                </div>
                <h3 className="font-bold text-white text-[14px] tracking-tight truncate">{task.script}</h3>
              </div>
              <ChevronRight size={18} className="text-[var(--text-dim)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function Recorder({ task, onBack, onComplete }: { task: Task, onBack: () => void, onComplete: () => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(30);
  const [totalDuration, setTotalDuration] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const intervalRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (isRecording) {
      intervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => {
          if (prev >= 29.9) {
            stopRecording();
            return 30;
          }
          return prev + 0.1;
        });
      }, 100);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRecording]);

  async function startRecording() {
    try {
      setUploadError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        const audio = new Audio(url);
        audio.onloadedmetadata = () => {
          setTotalDuration(audio.duration);
          setTrimEnd(audio.duration);
        };
      };
      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      setAudioBlob(null);
      setAudioUrl(null);
    } catch (err) {
      setUploadError('Microphone access denied. Please check hardware connection.');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      setIsRecording(false);
    }
  }

  async function handleUpload() {
    if (!audioBlob || !audioUrl) return;
    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      let finalBlob = audioBlob;
      if (trimStart > 0 || trimEnd < totalDuration) {
        const audioCtx = new AudioContext();
        const arrayBuffer = await audioBlob.arrayBuffer();
        const fullBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        const startOffset = Math.floor(trimStart * fullBuffer.sampleRate);
        const endOffset = Math.floor(trimEnd * fullBuffer.sampleRate);
        const frameCount = endOffset - startOffset;
        const trimmedBuffer = audioCtx.createBuffer(fullBuffer.numberOfChannels, frameCount, fullBuffer.sampleRate);

        for (let i = 0; i < fullBuffer.numberOfChannels; i++) {
          trimmedBuffer.copyToChannel(fullBuffer.getChannelData(i).slice(startOffset, endOffset), i);
        }
        finalBlob = new Blob([audioBufferToWav(trimmedBuffer)], { type: 'audio/wav' });
      }

      const formData = new FormData();
      formData.append('taskId', task.taskId);
      formData.append('row', task.row.toString());
      formData.append('audio', finalBlob);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload', true);
      xhr.withCredentials = true; // Essential for session cookies in iframes

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100);
          setUploadProgress(progress);
        }
      };

      xhr.onload = () => {
        if (xhr.status === 200) {
          onComplete();
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            setUploadError(err.error || 'Upload failed');
          } catch {
            setUploadError('Critical: Uplink failed. Please retry.');
          }
          setIsUploading(false);
        }
      };

      xhr.onerror = () => {
        setUploadError('Network error: External link severed.');
        setIsUploading(false);
      };

      xhr.send(formData);
    } catch (err) {
      setUploadError('Audio processing error. Signal corrupt.');
      setIsUploading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 h-full bg-[var(--border)] gap-[1px]">
      {/* Left Column: Script */}
      <section className="bg-[var(--bg)] p-10 flex flex-col h-full overflow-y-auto custom-scrollbar">
        <button onClick={onBack} className="flex items-center gap-2 text-[var(--text-dim)] hover:text-white mb-10 transition-colors uppercase font-mono text-[10px] tracking-widest">
          <ChevronLeft size={16} /> Exit Sequence
        </button>
        <div className="text-[11px] uppercase tracking-[0.2em] font-mono text-[var(--text-dim)] mb-6">Script to Read</div>
        <div className="script-content text-2xl leading-relaxed text-white font-light">
          {task.script}
          <div className="mt-10 pt-10 border-t border-[var(--border)] text-sm text-[var(--text-dim)]">
            Ensure you are in a quiet environment without background noise. Your recording will automatically stop at 00:30.00.
          </div>
        </div>
      </section>

      {/* Right Column: Recorder */}
      <section className="bg-[var(--bg)] p-10 flex flex-col items-center justify-center gap-10 relative">
        <div className="text-[11px] uppercase tracking-[0.2em] font-mono text-[var(--text-dim)] absolute top-10 right-10">Recording Console</div>
        
        {/* Visualizer Mockup */}
        <div className="w-full flex items-center justify-center gap-1.5 h-20">
          {[...Array(20)].map((_, i) => (
            <motion.div 
              key={i}
              animate={isRecording ? { height: [10, Math.random() * 60 + 10, 10] } : { height: 20 }}
              transition={isRecording ? { repeat: Infinity, duration: 0.5, delay: i * 0.05 } : {}}
              className={`w-1 rounded-full ${isRecording && i < 15 ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'}`}
            />
          ))}
        </div>

        <div className="font-mono text-6xl font-bold tracking-tighter text-white">
          00:{recordingTime.toFixed(1).padStart(4, '0')}
        </div>

        {uploadError && (
          <div className="w-full max-w-md mb-8">
            <div className="bg-[var(--accent)]/5 border border-[var(--accent)]/30 rounded-xl p-5 flex gap-4 text-xs">
              <AlertCircle className="text-[var(--accent)] shrink-0" size={18} />
              <div className="text-[var(--text)] leading-relaxed">
                <span className="text-[var(--accent)] font-black block mb-2 tracking-tighter italic uppercase text-[10px]">Critical Uplink Alert</span>
                {uploadError}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-8">
          {!audioUrl ? (
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`group flex h-20 w-20 items-center justify-center rounded-full transition-all duration-300 ${
                isRecording ? 'bg-[var(--accent)] shadow-[0_0_30px_rgba(255,59,48,0.4)]' : 'bg-white hover:bg-gray-200'
              }`}
            >
              {isRecording ? <div className="w-6 h-6 bg-white rounded-sm" /> : <Mic className="text-[var(--bg)]" size={32} />}
            </button>
          ) : (
            <div className="flex flex-col items-center gap-8 w-full max-w-md">
              <div className="flex items-center gap-6">
                <button 
                  onClick={() => {
                    if (isPlaying) audioRef.current?.pause();
                    else audioRef.current?.play();
                    setIsPlaying(!isPlaying);
                  }}
                  className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] text-white hover:bg-[var(--surface)] transition-all"
                >
                  {isPlaying ? <Pause size={24} /> : <Play size={24} fill="currentColor" />}
                </button>
                <div className="font-mono uppercase text-[10px] tracking-widest text-[var(--text-dim)]">
                  Captured: {(totalDuration).toFixed(1)}s
                </div>
              </div>

              {/* Trimming Slider */}
              <div className="w-full bg-[var(--surface)] p-6 rounded-xl border border-[var(--border)]">
                <div className="flex justify-between items-center mb-6">
                  <span className="text-[9px] font-mono text-[var(--text-dim)] uppercase tracking-widest">Basic Editing: Trim</span>
                  <span className="text-[9px] font-mono text-white">{(trimEnd - trimStart).toFixed(1)}s Final</span>
                </div>
                <div className="space-y-6">
                  <div className="flex items-center gap-4">
                    <span className="text-[9px] font-mono text-[var(--text-dim)] w-8">START</span>
                    <input type="range" min={0} max={totalDuration} step={0.1} value={trimStart}
                      onChange={(e) => setTrimStart(Math.min(parseFloat(e.target.value), trimEnd - 0.5))}
                      className="flex-1 accent-[var(--accent)] h-1 bg-[var(--border)] rounded-full appearance-none cursor-pointer"
                    />
                    <span className="text-[9px] font-mono text-white w-8">{trimStart.toFixed(1)}s</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-[9px] font-mono text-[var(--text-dim)] w-8">END</span>
                    <input type="range" min={0} max={totalDuration} step={0.1} value={trimEnd}
                      onChange={(e) => setTrimEnd(Math.max(parseFloat(e.target.value), trimStart + 0.5))}
                      className="flex-1 accent-[var(--accent)] h-1 bg-[var(--border)] rounded-full appearance-none cursor-pointer"
                    />
                    <span className="text-[9px] font-mono text-white w-8">{trimEnd.toFixed(1)}s</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 w-full">
                <button onClick={() => { setAudioUrl(null); setAudioBlob(null); setUploadError(null); }}
                  className="flex-1 px-6 py-4 rounded-lg bg-[var(--surface)] border border-[var(--border)] font-bold text-[10px] uppercase tracking-widest text-[var(--text-dim)] hover:text-white transition-all"
                >
                  Reject
                </button>
                <button onClick={handleUpload} disabled={isUploading}
                  className="flex-1 px-6 py-4 rounded-lg bg-[var(--success)] font-bold text-[10px] uppercase tracking-widest text-white shadow-lg shadow-green-500/20 active:scale-95 disabled:opacity-50"
                >
                  {isUploading ? `${uploadProgress}% Transmitting...` : 'Submit Final'}
                </button>
              </div>
            </div>
          )}
        </div>
        
        {isUploading && (
          <div className="w-full max-w-md mt-6">
            <div className="h-1 w-full bg-[var(--border)] rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${uploadProgress}%` }} className="h-full bg-[var(--success)]" />
            </div>
            <p className="mt-3 text-center text-[9px] font-mono text-[var(--text-dim)] uppercase tracking-widest">Uploading to Google Drive...</p>
          </div>
        )}

        <audio ref={audioRef} src={audioUrl || undefined} onEnded={() => setIsPlaying(false)} 
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime < trimStart) e.currentTarget.currentTime = trimStart;
            if (e.currentTarget.currentTime > trimEnd) {
              e.currentTarget.currentTime = trimStart; e.currentTarget.pause(); setIsPlaying(false);
            }
          }}
        />
      </section>
    </div>
  );
}

function AdminPanel({ onBack }: { onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<'users' | 'assignments'>('assignments');
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/admin/${activeTab}`, {
      credentials: 'include'
    })
      .then(res => res.json())
      .then(setData);
  }, [activeTab]);

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 text-[var(--text-dim)] hover:text-white transition-colors">
            <ChevronLeft size={24} />
          </button>
          <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">Command Control</h2>
        </div>
        <div className="flex gap-1 p-1 bg-[var(--surface)] rounded-lg border border-[var(--border)]">
          <button 
            onClick={() => setActiveTab('assignments')}
            className={`px-4 py-2 text-[10px] font-mono uppercase tracking-widest rounded-md transition-all ${activeTab === 'assignments' ? 'bg-[var(--accent)] text-white shadow-lg' : 'text-[var(--text-dim)] hover:text-white'}`}
          >
            Assignment Logs
          </button>
          <button 
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 text-[10px] font-mono uppercase tracking-widest rounded-md transition-all ${activeTab === 'users' ? 'bg-[var(--accent)] text-white shadow-lg' : 'text-[var(--text-dim)] hover:text-white'}`}
          >
            User Database
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <table className="w-full text-left font-mono text-[11px] uppercase tracking-wider">
          <thead className="bg-[var(--bg)] text-[var(--text-dim)]">
            <tr>
              {activeTab === 'assignments' ? (
                <>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Operator</th>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Status</th>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Archive</th>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Timestamp</th>
                </>
              ) : (
                <>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">UID</th>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Subject Name</th>
                  <th className="px-8 py-5 border-b border-[var(--border)] font-black">Privilege</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] text-[var(--text)]">
            {data.map((item, i) => (
              <tr key={i} className="hover:bg-white/5 transition-colors">
                {activeTab === 'assignments' ? (
                  <>
                    <td className="px-8 py-5 font-bold">{item.userId}</td>
                    <td className="px-8 py-5">
                      <span className={`px-2 py-1 rounded-sm text-[9px] ${item.status === 'completed' ? 'bg-[var(--success)]/20 text-[var(--success)] border border-[var(--success)]/30' : 'bg-amber-500/20 text-amber-500 border border-amber-500/30'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      {item.driveUrl ? (
                         <a href={item.driveUrl} target="_blank" className="text-[var(--accent)] hover:underline flex items-center gap-1">
                           Access <ChevronRight size={12} />
                         </a>
                      ) : '-'}
                    </td>
                    <td className="px-8 py-5 text-[10px] opacity-50">{item.date ? new Date(item.date).toLocaleString() : '-'}</td>
                  </>
                ) : (
                  <>
                    <td className="px-8 py-5 font-bold text-[var(--text-dim)]">#{item.id}</td>
                    <td className="px-8 py-5 font-bold">{item.name}</td>
                    <td className="px-8 py-5 text-[var(--accent)] font-black italic">{item.role}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    checkSession();
  }, []);

  useEffect(() => {
    if (user) {
      const checkHealth = () => {
        fetch('/api/health', {
        credentials: 'include'
      })
          .then(res => res.json())
          .then(setHealth)
          .catch(() => setHealth({ status: 'error', error: 'Uplink severed' }));
      };
      checkHealth();
      const interval = setInterval(checkHealth, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  async function checkSession() {
    try {
      const res = await fetch('/api/auth/session', {
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        fetchTasks();
      }
    } catch (err) {} 
    finally { setLoading(false); }
  }

  async function fetchTasks() {
    try {
      const res = await fetch('/api/tasks', {
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        console.log('OPERATIONAL LOAD:', data.length, 'tasks matched.');
        setTasks(data);
      }
    } catch (err) {
      console.error('Task Uplink Error:', err);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { 
      method: 'POST',
      credentials: 'include'
    });
    setUser(null);
    setSelectedTask(null);
    setShowAdmin(false);
  }

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] font-mono text-[var(--accent)] text-xs tracking-[0.5em] uppercase blink">
      Initializing System...
    </div>
  );

  if (!user) return <LoginScreen onLogin={(u) => { setUser(u); fetchTasks(); }} />;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans">
      <header className="h-[60px] px-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] sticky top-0 z-50">
        <div className="flex items-center gap-10">
          <div className="flex items-center gap-3">
             <div className="h-8 w-8 rounded-full bg-[var(--accent)] overflow-hidden border border-[var(--accent)]">
                <img src="/logo.png" alt="SL" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.parentElement!.style.display = 'none')} />
             </div>
             <div className="font-extrabold text-xl tracking-tight text-white uppercase italic">Spire<span className="text-[var(--accent)]">Lab</span></div>
          </div>
          {health?.status === 'ok' ? (
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded bg-green-500/5 border border-green-500/20 text-[9px] font-mono text-[var(--success)] uppercase tracking-wider">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-pulse" /> Uplink Active
            </div>
          ) : health ? (
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded bg-red-500/5 border border-red-500/20 text-[9px] font-mono text-[var(--accent)] uppercase tracking-wider group relative cursor-help">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" /> 
              Link Error
              <div className="absolute top-full mt-2 left-0 w-64 p-3 bg-[var(--surface)] border border-[var(--border)] rounded shadow-2xl hidden group-hover:block text-white normal-case leading-relaxed font-sans z-[100]">
                <div className="text-[10px] font-bold text-[var(--accent)] mb-1 uppercase font-mono">System Diagnostic</div>
                {health.error || 'Check cloud permissions.'}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="text-[var(--text-dim)] font-mono text-[10px]">OPERATOR:</span>
            <span className="font-bold text-white uppercase text-xs">{user.name}</span>
          </div>
          <span className="opacity-30">|</span>
          <span className="text-[var(--text-dim)] font-mono text-[10px]">#ID: {user.id}</span>
          
          <div className="flex items-center gap-2 ml-4">
            {user.role === 'admin' && (
              <button 
                onClick={() => { setShowAdmin(!showAdmin); setSelectedTask(null); }}
                className={`p-2 rounded transition-colors ${showAdmin ? 'text-[var(--accent)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}
              >
                <LayoutDashboard size={18} />
              </button>
            )}
            <button 
              onClick={handleLogout}
              className="p-2 text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2 bg-[var(--border)] gap-[1px]">
        <AnimatePresence mode="wait">
          {showAdmin ? (
            <motion.div key="admin" className="col-span-full bg-[var(--bg)] h-full overflow-y-auto custom-scrollbar p-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <AdminPanel onBack={() => setShowAdmin(false)} />
            </motion.div>
          ) : selectedTask ? (
            <motion.div key="recorder" className="col-span-full h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Recorder 
                task={selectedTask} 
                onBack={() => setSelectedTask(null)} 
                onComplete={() => {
                  setSelectedTask(null);
                  fetchTasks();
                }}
              />
            </motion.div>
          ) : (
            <motion.div key="list" className="col-span-full bg-[var(--bg)] min-h-0 overflow-y-auto custom-scrollbar p-6 md:p-12 lg:p-16 flex flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="w-full max-w-2xl">
                <TaskList tasks={tasks} onSelect={setSelectedTask} user={user} onRefresh={fetchTasks} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="h-20 bg-[var(--surface)] border-t border-[var(--border)] flex items-center px-10 gap-6">
         <p className="text-[10px] font-mono uppercase text-[var(--text-dim)] tracking-[0.2em] whitespace-nowrap">© 2026 SPIRE LAB SYSTEM • SECURE UPLINK</p>
      </footer>
    </div>
  );
}
