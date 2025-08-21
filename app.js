// app.js - face recognition attendance demo (runs in browser)
// NOTE: You must download the face-api models and place them in ./models/
// Models required: face_recognition_model, face_landmark_68_model, ssd_mobilenetv1 (or tiny_face_detector)
// See README.md for instructions.

const video = document.getElementById('video');
const overlay = document.getElementById('overlay');
const ctx = overlay.getContext('2d');
const attendanceList = document.getElementById('attendanceList');
const photoUpload = document.getElementById('photoUpload');
const startCameraBtn = document.getElementById('startCamera');
const stopCameraBtn = document.getElementById('stopCamera');
const clearDbBtn = document.getElementById('clearDatabase');
const exportBtn = document.getElementById('exportData');
const markAbsentBtn = document.getElementById('markAbsent');
const dbInfo = document.getElementById('dbInfo');

const STORAGE_KEY = 'face-attendance-db-v1';

let labeledDescriptors = []; // Array of { label, descriptors: [Float32Array,...] }
let faceMatcher = null;
let stream = null;
let scanningInterval = null;

// Utility: save/load database (labels + descriptors) to localStorage (descriptors converted to arrays)
function saveDatabase() {
  const payload = labeledDescriptors.map(ld => ({
    label: ld.label,
    descriptors: ld.descriptors.map(d => Array.from(d))
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  updateDbInfo();
}

function loadDatabase() {
  labeledDescriptors = [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    for (const item of data) {
      const descs = item.descriptors.map(a => new Float32Array(a));
      labeledDescriptors.push(new faceapi.LabeledFaceDescriptors(item.label, descs));
    }
  } catch (e) {
    console.error('Failed to load DB', e);
  }
  if (labeledDescriptors.length) {
    faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);
  }
  updateDbInfo();
}

function updateDbInfo() {
  dbInfo.textContent = `${labeledDescriptors.length} student(s) in database`;
}

// Load models
async function loadModels() {
  const modelUrl = './models';
  await faceapi.nets.ssdMobilenetv1.loadFromUri(modelUrl);
  await faceapi.nets.faceLandmark68Net.loadFromUri(modelUrl);
  await faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl);
}

// Handle photo uploads (staff)
photoUpload.addEventListener('change', async (evt) => {
  const files = Array.from(evt.target.files || []);
  if (!files.length) return alert('No files selected');
  for (const file of files) {
    try {
      const img = await faceapi.bufferToImage(file);
      const fullDesc = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
      if (!fullDesc) { alert(`No face detected in ${file.name}. Use a clear frontal photo.`); continue; }
      const name = prompt(`Enter student name for "${file.name}" (case-sensitive):`);
      if (!name) continue;
      // Add to labeledDescriptors
      const existing = labeledDescriptors.find(ld => ld.label === name);
      if (existing) {
        existing.descriptors.push(fullDesc.descriptor);
      } else {
        labeledDescriptors.push(new faceapi.LabeledFaceDescriptors(name, [fullDesc.descriptor]));
      }
      faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);
      saveDatabase();
      alert(`${name} added/updated in database.`);
    } catch (err) {
      console.error(err);
      alert('Error processing ' + file.name);
    }
  }
  photoUpload.value = '';
});

// Camera controls
startCameraBtn.addEventListener('click', async () => {
  try {
    await loadModels();
  } catch (e) {
    alert('Failed to load models. Make sure ./models folder exists. See README.');
    console.error(e);
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: {} });
    video.srcObject = stream;
    video.play();
    startScanning();
  } catch (err) {
    alert('Camera access denied or not available: ' + err);
  }
});

stopCameraBtn.addEventListener('click', () => {
  stopScanning();
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  ctx.clearRect(0,0,overlay.width,overlay.height);
});

clearDbBtn.addEventListener('click', () => {
  if (!confirm('Clear stored student database?')) return;
  localStorage.removeItem(STORAGE_KEY);
  labeledDescriptors = [];
  faceMatcher = null;
  updateDbInfo();
  alert('Database cleared');
});

exportBtn.addEventListener('click', () => {
  const raw = localStorage.getItem(STORAGE_KEY) || '[]';
  const blob = new Blob([raw], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'face-attendance-db.json';
  a.click();
  URL.revokeObjectURL(url);
});

markAbsentBtn.addEventListener('click', () => {
  // Mark all known students absent if not currently present
  const presentIds = Array.from(attendanceList.querySelectorAll('li')).map(li => li.dataset.label);
  const absent = labeledDescriptors.map(ld => ld.label).filter(l => !presentIds.includes(l));
  for (const name of absent) {
    if (!document.getElementById('absent-'+name)) {
      const li = document.createElement('li');
      li.id = 'absent-'+name;
      li.dataset.label = name;
      li.textContent = name + ' — Absent';
      li.style.background = '#ffe4e6';
      attendanceList.appendChild(li);
    }
  }
});

// Recognition loop
function startScanning() {
  if (!faceMatcher && labeledDescriptors.length) {
    faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);
  }
  if (scanningInterval) clearInterval(scanningInterval);
  scanningInterval = setInterval(async () => {
    if (video.paused || video.readyState < 2) return;
    const detections = await faceapi.detectAllFaces(video).withFaceLandmarks().withFaceDescriptors();
    const resized = faceapi.resizeResults(detections, { width: video.width, height: video.height });
    ctx.clearRect(0,0,overlay.width,overlay.height);
    for (const det of resized) {
      const best = faceMatcher ? faceMatcher.findBestMatch(det.descriptor) : { label: 'unknown' };
      const box = det.detection.box;
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#10b981';
      ctx.fillText(best.toString(), box.x + 4, box.y + box.height + 18);
      if (best.label && best.label !== 'unknown') {
        markPresent(best.label);
      }
    }
  }, 900);
}

function stopScanning() {
  if (scanningInterval) { clearInterval(scanningInterval); scanningInterval = null; }
}

function markPresent(name) {
  if (document.querySelector('[data-label="'+name+'"]')) return;
  const li = document.createElement('li');
  li.dataset.label = name;
  li.textContent = name + ' — Present';
  li.style.background = '#dcfce7';
  attendanceList.appendChild(li);
}

// Init
function init() {
  loadDatabase();
  updateDbInfo();
  // set overlay size to video size
  overlay.width = 640;
  overlay.height = 480;
  dbInfo.textContent = 'Initializing...';
  setTimeout(() => updateDbInfo(), 200);
}

window.addEventListener('DOMContentLoaded', init);
